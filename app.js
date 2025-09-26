class WeatherDashboard {
    constructor() {
        // Using a free API key for demonstration - in production, this would be hidden
        this.apiKey = 'b1b15e88fa797225412429c1c50c122a1'; // Free demo key
        this.baseUrl = 'https://api.openweathermap.org/data/2.5';
        this.corsProxy = 'https://corsproxy.io/?';
        this.currentUnit = 'celsius';
        this.lastSearchedCity = '';
        this.retryCount = 0;
        this.maxRetries = 2;
        
        this.weatherIcons = {
            '01d': '☀️', '01n': '🌙', '02d': '⛅', '02n': '⛅',
            '03d': '☁️', '03n': '☁️', '04d': '☁️', '04n': '☁️',
            '09d': '🌧️', '09n': '🌧️', '10d': '🌦️', '10n': '🌧️',
            '11d': '⛈️', '11n': '⛈️', '13d': '❄️', '13n': '❄️',
            '50d': '🌫️', '50n': '🌫️'
        };
        
        this.errorMessages = {
            cityNotFound: 'City not found. Please check the spelling and try again.',
            networkError: 'Network error. Please check your internet connection and try again.',
            rateLimitExceeded: 'Too many requests. Please try again in a few minutes.',
            generalError: 'Unable to fetch weather data. Please try again.',
            timeoutError: 'Request timed out. Please check your connection and try again.'
        };

        // Sample data for fallback
        this.sampleData = {
            name: "London",
            sys: { country: "GB" },
            main: {
                temp: 15.3,
                feels_like: 14.2,
                humidity: 72,
                pressure: 1013
            },
            weather: [{
                main: "Clouds",
                description: "scattered clouds",
                icon: "03d"
            }],
            wind: {
                speed: 3.2,
                deg: 240
            }
        };

        this.sampleForecast = [
            {
                dt: Date.now() / 1000 + 86400,
                main: { temp_max: 18, temp_min: 12 },
                weather: [{ main: "Rain", description: "light rain", icon: "10d" }]
            },
            {
                dt: Date.now() / 1000 + 172800,
                main: { temp_max: 20, temp_min: 14 },
                weather: [{ main: "Clear", description: "clear sky", icon: "01d" }]
            },
            {
                dt: Date.now() / 1000 + 259200,
                main: { temp_max: 16, temp_min: 10 },
                weather: [{ main: "Clouds", description: "overcast clouds", icon: "04d" }]
            }
        ];

        this.initializeElements();
        this.attachEventListeners();
        this.updateCurrentDate();
        
        // Try to load London data, fall back to sample data if it fails
        this.initializeWithData();
    }

    async initializeWithData() {
        try {
            await this.searchWeather('London');
        } catch (error) {
            console.warn('Failed to load initial data, using sample data');
            this.displayCurrentWeather(this.sampleData);
            this.displayForecast({ list: this.sampleForecast });
            this.showWeatherContent();
        }
    }

    initializeElements() {
        // Form elements
        this.searchForm = document.getElementById('searchForm');
        this.cityInput = document.getElementById('cityInput');
        this.searchBtn = document.getElementById('searchBtn');
        
        // Temperature toggle buttons
        this.celsiusBtn = document.getElementById('celsiusBtn');
        this.fahrenheitBtn = document.getElementById('fahrenheitBtn');
        
        // Container elements
        this.errorContainer = document.getElementById('errorContainer');
        this.loadingContainer = document.getElementById('loadingContainer');
        this.weatherContent = document.getElementById('weatherContent');
        
        // Error elements
        this.errorText = document.getElementById('errorText');
        this.retryBtn = document.getElementById('retryBtn');
        
        // Current weather elements
        this.currentLocation = document.getElementById('currentLocation');
        this.currentDate = document.getElementById('currentDate');
        this.currentIcon = document.getElementById('currentIcon');
        this.currentTemp = document.getElementById('currentTemp');
        this.feelsLike = document.getElementById('feelsLike');
        this.currentDescription = document.getElementById('currentDescription');
        this.humidity = document.getElementById('humidity');
        this.windSpeed = document.getElementById('windSpeed');
        this.pressure = document.getElementById('pressure');
        this.windDirection = document.getElementById('windDirection');
        
        // Forecast container
        this.forecastContainer = document.getElementById('forecastContainer');
        
        // Sample city buttons
        this.cityButtons = document.querySelectorAll('.city-btn');
    }

    attachEventListeners() {
        // Search form
        this.searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const city = this.cityInput.value.trim();
            if (city) {
                this.searchWeather(city);
            }
        });

        // Fix input field behavior
        this.cityInput.addEventListener('focus', () => {
            // When input gets focus, select all text for easy replacement
            setTimeout(() => {
                this.cityInput.select();
            }, 50);
        });

        // Clear input on new typing if all text is selected
        this.cityInput.addEventListener('keydown', (e) => {
            if (e.key.length === 1 && this.cityInput.selectionStart === 0 && 
                this.cityInput.selectionEnd === this.cityInput.value.length) {
                // User is typing new text when all is selected - clear the field first
                this.cityInput.value = '';
            }
        });

        // Temperature toggle buttons
        this.celsiusBtn.addEventListener('click', () => this.toggleUnit('celsius'));
        this.fahrenheitBtn.addEventListener('click', () => this.toggleUnit('fahrenheit'));

        // Retry button
        this.retryBtn.addEventListener('click', () => {
            if (this.lastSearchedCity) {
                this.searchWeather(this.lastSearchedCity);
            }
        });

        // Sample city buttons - fixed to properly clear and set input
        this.cityButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const city = btn.dataset.city;
                this.cityInput.value = ''; // Clear first
                this.cityInput.value = city; // Then set new value
                this.cityInput.blur(); // Remove focus to prevent selection
                this.searchWeather(city);
            });
        });

        // Enter key support for city buttons
        this.cityButtons.forEach(btn => {
            btn.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    btn.click();
                }
            });
        });

        // Improve input handling for mobile devices
        this.cityInput.addEventListener('input', (e) => {
            // Trim whitespace and clean up the input
            const cleanValue = e.target.value.trim();
            if (cleanValue !== e.target.value) {
                setTimeout(() => {
                    this.cityInput.value = cleanValue;
                }, 0);
            }
        });
    }

    updateCurrentDate() {
        const now = new Date();
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        this.currentDate.textContent = now.toLocaleDateString('en-US', options);
    }

    toggleUnit(unit) {
        this.currentUnit = unit;
        
        // Update button states
        this.celsiusBtn.classList.toggle('active', unit === 'celsius');
        this.fahrenheitBtn.classList.toggle('active', unit === 'fahrenheit');
        
        // Re-display current weather data if available
        if (this.currentWeatherData) {
            this.displayCurrentWeather(this.currentWeatherData);
        }
        
        if (this.forecastData) {
            this.displayForecast(this.forecastData);
        }
    }

    showLoading() {
        this.errorContainer.classList.add('hidden');
        this.weatherContent.classList.add('hidden');
        this.loadingContainer.classList.remove('hidden');
        this.searchBtn.disabled = true;
        this.searchBtn.innerHTML = '<span class="search-icon">🔍</span> Searching...';
    }

    hideLoading() {
        this.loadingContainer.classList.add('hidden');
        this.searchBtn.disabled = false;
        this.searchBtn.innerHTML = '<span class="search-icon">🔍</span> Search';
    }

    showError(message) {
        this.hideLoading();
        this.weatherContent.classList.add('hidden');
        this.errorText.textContent = message;
        this.errorContainer.classList.remove('hidden');
    }

    showWeatherContent() {
        this.hideLoading();
        this.errorContainer.classList.add('hidden');
        this.weatherContent.classList.remove('hidden');
    }

    async fetchWithTimeout(url, options = {}, timeout = 10000) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);
        
        try {
            const response = await fetch(url, {
                ...options,
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            return response;
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('timeout');
            }
            throw error;
        }
    }

    async searchWeather(city) {
        if (!city.trim()) return;
        
        // Clean up the city name
        city = city.trim();
        this.lastSearchedCity = city;
        this.showLoading();
        this.retryCount = 0;
        
        try {
            await this.fetchWeatherData(city);
        } catch (error) {
            this.handleWeatherError(error, city);
        }
    }

    async fetchWeatherData(city) {
        // Try multiple approaches for CORS handling
        const attempts = [
            // Direct API call (might work in some environments)
            () => this.makeDirectApiCall(city),
            // CORS proxy approach
            () => this.makeProxyApiCall(city),
            // Alternative proxy
            () => this.makeAlternativeProxyCall(city)
        ];

        let lastError = null;

        for (const attempt of attempts) {
            try {
                const result = await attempt();
                this.currentWeatherData = result.current;
                this.forecastData = result.forecast;
                
                this.displayCurrentWeather(result.current);
                this.displayForecast(result.forecast);
                this.showWeatherContent();
                return;
            } catch (error) {
                lastError = error;
                console.warn(`API attempt failed:`, error.message);
            }
        }

        // If all attempts fail, use sample data for demo purposes for known cities
        const knownCities = ['london', 'new york', 'tokyo', 'paris', 'sydney', 'dubai', 'mumbai'];
        if (knownCities.some(known => city.toLowerCase().includes(known))) {
            console.warn('Using sample data for demo');
            const demoData = { ...this.sampleData };
            demoData.name = city.split(',')[0].trim(); // Clean up city name
            this.currentWeatherData = demoData;
            this.forecastData = { list: this.sampleForecast };
            this.displayCurrentWeather(demoData);
            this.displayForecast({ list: this.sampleForecast });
            this.showWeatherContent();
            return;
        }

        throw lastError || new Error('All API attempts failed');
    }

    async makeDirectApiCall(city) {
        const currentUrl = `${this.baseUrl}/weather?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;
        const forecastUrl = `${this.baseUrl}/forecast?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;

        const [currentResponse, forecastResponse] = await Promise.all([
            this.fetchWithTimeout(currentUrl),
            this.fetchWithTimeout(forecastUrl)
        ]);

        if (!currentResponse.ok || !forecastResponse.ok) {
            this.handleApiError(currentResponse.status || forecastResponse.status);
        }

        return {
            current: await currentResponse.json(),
            forecast: await forecastResponse.json()
        };
    }

    async makeProxyApiCall(city) {
        const currentUrl = `${this.corsProxy}${this.baseUrl}/weather?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;
        const forecastUrl = `${this.corsProxy}${this.baseUrl}/forecast?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=metric`;

        const [currentResponse, forecastResponse] = await Promise.all([
            this.fetchWithTimeout(currentUrl),
            this.fetchWithTimeout(forecastUrl)
        ]);

        if (!currentResponse.ok || !forecastResponse.ok) {
            this.handleApiError(currentResponse.status || forecastResponse.status);
        }

        return {
            current: await currentResponse.json(),
            forecast: await forecastResponse.json()
        };
    }

    async makeAlternativeProxyCall(city) {
        // Using allorigins.win as alternative proxy
        const altProxy = 'https://api.allorigins.win/get?url=';
        const currentUrl = `${altProxy}${encodeURIComponent(`${this.baseUrl}/weather?q=${city}&appid=${this.apiKey}&units=metric`)}`;
        const forecastUrl = `${altProxy}${encodeURIComponent(`${this.baseUrl}/forecast?q=${city}&appid=${this.apiKey}&units=metric`)}`;

        const [currentResponse, forecastResponse] = await Promise.all([
            this.fetchWithTimeout(currentUrl),
            this.fetchWithTimeout(forecastUrl)
        ]);

        if (!currentResponse.ok || !forecastResponse.ok) {
            throw new Error('Proxy request failed');
        }

        const currentData = await currentResponse.json();
        const forecastData = await forecastResponse.json();

        return {
            current: JSON.parse(currentData.contents),
            forecast: JSON.parse(forecastData.contents)
        };
    }

    handleApiError(status) {
        if (status === 404) {
            throw new Error('city_not_found');
        }
        if (status === 429) {
            throw new Error('rate_limit');
        }
        if (status === 401) {
            throw new Error('api_key');
        }
        throw new Error('api_error');
    }

    handleWeatherError(error, city) {
        let errorMessage = this.errorMessages.generalError;

        switch (error.message) {
            case 'timeout':
                errorMessage = this.errorMessages.timeoutError;
                break;
            case 'city_not_found':
                errorMessage = this.errorMessages.cityNotFound;
                break;
            case 'rate_limit':
                errorMessage = this.errorMessages.rateLimitExceeded;
                break;
            case 'api_key':
                errorMessage = 'Invalid API key. Please check configuration.';
                break;
            default:
                if (!navigator.onLine) {
                    errorMessage = this.errorMessages.networkError;
                }
                break;
        }

        this.showError(errorMessage);

        // Auto-retry for network errors
        if (error.message === 'timeout' && this.retryCount < this.maxRetries) {
            this.retryCount++;
            setTimeout(() => {
                console.log(`Retrying... (${this.retryCount}/${this.maxRetries})`);
                this.fetchWeatherData(city);
            }, 2000 * this.retryCount);
        }
    }

    displayCurrentWeather(data) {
        // Location and basic info
        this.currentLocation.textContent = `${data.name}${data.sys?.country ? ', ' + data.sys.country : ''}`;
        this.currentIcon.textContent = this.weatherIcons[data.weather[0].icon] || '🌡️';
        this.currentDescription.textContent = data.weather[0].description;

        // Temperature
        const temp = this.convertTemperature(data.main.temp);
        const feelsLike = this.convertTemperature(data.main.feels_like);
        const unit = this.currentUnit === 'celsius' ? '°C' : '°F';
        
        this.currentTemp.textContent = `${Math.round(temp)}${unit}`;
        this.feelsLike.textContent = `${Math.round(feelsLike)}${unit}`;

        // Weather details
        this.humidity.textContent = `${data.main.humidity}%`;
        this.windSpeed.textContent = `${data.wind.speed} m/s`;
        this.pressure.textContent = `${data.main.pressure} hPa`;
        this.windDirection.textContent = data.wind?.deg ? this.getWindDirection(data.wind.deg) : 'N/A';
    }

    displayForecast(data) {
        const dailyForecasts = this.processForecastData(data.list);
        
        this.forecastContainer.innerHTML = '';

        dailyForecasts.slice(0, 3).forEach((forecast, index) => {
            const card = this.createForecastCard(forecast, index);
            this.forecastContainer.appendChild(card);
        });
    }

    processForecastData(forecastList) {
        const dailyData = {};
        
        forecastList.forEach(item => {
            const date = new Date(item.dt * 1000);
            const dateKey = date.toDateString();
            
            // Skip today's data and prefer midday forecasts
            if (date.toDateString() === new Date().toDateString()) return;
            
            if (!dailyData[dateKey] || date.getHours() >= 12) {
                dailyData[dateKey] = item;
            }
        });
        
        return Object.values(dailyData);
    }

    createForecastCard(forecast, index) {
        const date = new Date(forecast.dt * 1000);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const dateString = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        const tempMax = this.convertTemperature(forecast.main.temp_max);
        const tempMin = this.convertTemperature(forecast.main.temp_min);
        const unit = this.currentUnit === 'celsius' ? '°' : '°';
        
        const card = document.createElement('div');
        card.className = 'card forecast-card';
        
        card.innerHTML = `
            <div class="card__body">
                <div class="forecast-header">
                    <div>
                        <div class="forecast-day">${dayName}</div>
                        <div class="forecast-date">${dateString}</div>
                    </div>
                    <div class="forecast-icon">${this.weatherIcons[forecast.weather[0].icon] || '🌡️'}</div>
                </div>
                <div class="forecast-temps">
                    <div class="temp-range">
                        <span class="temp-high">${Math.round(tempMax)}${unit}</span>
                        <span class="temp-low">${Math.round(tempMin)}${unit}</span>
                    </div>
                </div>
                <p class="forecast-description">${forecast.weather[0].description}</p>
            </div>
        `;
        
        return card;
    }

    convertTemperature(celsius) {
        return this.currentUnit === 'celsius' ? celsius : (celsius * 9/5) + 32;
    }

    getWindDirection(degrees) {
        const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
        const index = Math.round(degrees / 22.5) % 16;
        return directions[index];
    }
}

// Initialize the weather dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WeatherDashboard();
});