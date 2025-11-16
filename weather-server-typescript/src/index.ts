import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const NWS_API_BASE = "https://api.weather.gov";
const USER_AGENT = "weather-app/1.0";

// Helper function for making NWS API requests
async function makeNWSRequest<T>(url: string): Promise<T | null> {
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/geo+json",
  };

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error("Error making NWS request:", error);
    return null;
  }
}

interface AlertFeature {
  properties: {
    event?: string;
    areaDesc?: string;
    severity?: string;
    status?: string;
    headline?: string;
  };
}

// Format alert data
function formatAlert(feature: AlertFeature): string {
  const props = feature.properties;
  return [
    `Event: ${props.event || "Unknown"}`,
    `Area: ${props.areaDesc || "Unknown"}`,
    `Severity: ${props.severity || "Unknown"}`,
    `Status: ${props.status || "Unknown"}`,
    `Headline: ${props.headline || "No headline"}`,
    "---",
  ].join("\n");
}

interface ForecastPeriod {
  name?: string;
  temperature?: number;
  temperatureUnit?: string;
  windSpeed?: string;
  windDirection?: string;
  shortForecast?: string;
}

interface AlertsResponse {
  features: AlertFeature[];
}

interface PointsResponse {
  properties: {
    forecast?: string;
  };
}

interface ForecastResponse {
  properties: {
    periods: ForecastPeriod[];
  };
}

// Mock weather data interface
interface MockWeatherData {
  city: string;
  country: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDirection: string;
  condition: string;
  visibility: number;
  uvIndex: number;
  sunrise: string;
  sunset: string;
}

// Generate mock weather data
function generateMockWeatherData(city: string): MockWeatherData {
  // Sample mock data for different cities
  const mockCities: Record<string, Partial<MockWeatherData>> = {
    "New York": {
      city: "New York",
      country: "US",
      temperature: 22,
      feelsLike: 24,
      humidity: 65,
      pressure: 1015,
      windSpeed: 12,
      windDirection: "NW",
      condition: "Partly Cloudy",
      visibility: 16,
      uvIndex: 5,
      sunrise: "06:45 AM",
      sunset: "7:30 PM"
    },
    "London": {
      city: "London",
      country: "UK",
      temperature: 15,
      feelsLike: 14,
      humidity: 75,
      pressure: 1008,
      windSpeed: 18,
      windDirection: "SW",
      condition: "Rainy",
      visibility: 8,
      uvIndex: 2,
      sunrise: "7:15 AM",
      sunset: "4:45 PM"
    },
    "Tokyo": {
      city: "Tokyo",
      country: "JP",
      temperature: 28,
      feelsLike: 31,
      humidity: 70,
      pressure: 1010,
      windSpeed: 8,
      windDirection: "SE",
      condition: "Sunny",
      visibility: 20,
      uvIndex: 8,
      sunrise: "4:50 AM",
      sunset: "6:30 PM"
    },
    "Sydney": {
      city: "Sydney",
      country: "AU",
      temperature: 19,
      feelsLike: 18,
      humidity: 60,
      pressure: 1020,
      windSpeed: 15,
      windDirection: "E",
      condition: "Clear",
      visibility: 25,
      uvIndex: 6,
      sunrise: "6:30 AM",
      sunset: "5:15 PM"
    },
    "Paris": {
      city: "Paris",
      country: "FR",
      temperature: 18,
      feelsLike: 17,
      humidity: 68,
      pressure: 1012,
      windSpeed: 10,
      windDirection: "N",
      condition: "Cloudy",
      visibility: 12,
      uvIndex: 3,
      sunrise: "8:10 AM",
      sunset: "8:45 PM"
    }
  };

  // Return mock data for the specified city or default to New York
  const baseData = mockCities[city] || mockCities["New York"];
  
  // Add some randomness to make it more realistic
  return {
    ...baseData,
    temperature: (baseData.temperature || 20) + Math.floor(Math.random() * 3) - 1,
    feelsLike: (baseData.feelsLike || 20) + Math.floor(Math.random() * 3) - 1,
    humidity: Math.min(100, Math.max(0, (baseData.humidity || 50) + Math.floor(Math.random() * 10) - 5)),
    pressure: (baseData.pressure || 1013) + Math.floor(Math.random() * 10) - 5,
    windSpeed: Math.max(0, (baseData.windSpeed || 10) + Math.floor(Math.random() * 5) - 2),
  } as MockWeatherData;
}

// Format weather data for display
function formatMockWeatherData(weather: MockWeatherData): string {
  return [
    `🌍 Location: ${weather.city}, ${weather.country}`,
    `🌡️ Temperature: ${weather.temperature}°C (feels like ${weather.feelsLike}°C)`,
    `☁️ Condition: ${weather.condition}`,
    `💧 Humidity: ${weather.humidity}%`,
    `🔽 Pressure: ${weather.pressure} hPa`,
    `💨 Wind: ${weather.windSpeed} km/h from ${weather.windDirection}`,
    `👁️ Visibility: ${weather.visibility} km`,
    `☀️ UV Index: ${weather.uvIndex}`,
    `🌅 Sunrise: ${weather.sunrise}`,
    `🌇 Sunset: ${weather.sunset}`
  ].join("\n");
}

// Create server instance
const server = new McpServer({
  name: "weather",
  version: "1.0.0",
});

// Register weather tools
server.tool(
  "get-alerts",
  "Get weather alerts for a state",
  {
    state: z.string().length(2).describe("Two-letter state code (e.g. CA, NY)"),
  },
  async ({ state }: { state: string }) => {
    const stateCode = state.toUpperCase();
    const alertsUrl = `${NWS_API_BASE}/alerts?area=${stateCode}`;
    const alertsData = await makeNWSRequest<AlertsResponse>(alertsUrl);

    if (!alertsData) {
      return {
        content: [
          {
            type: "text",
            text: "Failed to retrieve alerts data",
          },
        ],
      };
    }

    const features = alertsData.features || [];
    if (features.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No active alerts for ${stateCode}`,
          },
        ],
      };
    }

    const formattedAlerts = features.map(formatAlert);
    const alertsText = `Active alerts for ${stateCode}:\n\n${formattedAlerts.join("\n")}`;

    return {
      content: [
        {
          type: "text",
          text: alertsText,
        },
      ],
    };
  },
);

server.tool(
  "get-forecast",
  "Get weather forecast for a location",
  {
    latitude: z.number().min(-90).max(90).describe("Latitude of the location"),
    longitude: z
      .number()
      .min(-180)
      .max(180)
      .describe("Longitude of the location"),
  },
  async ({ latitude, longitude }: { latitude: number; longitude: number }) => {
    // Get grid point data
    const pointsUrl = `${NWS_API_BASE}/points/${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const pointsData = await makeNWSRequest<PointsResponse>(pointsUrl);

    if (!pointsData) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve grid point data for coordinates: ${latitude}, ${longitude}. This location may not be supported by the NWS API (only US locations are supported).`,
          },
        ],
      };
    }

    const forecastUrl = pointsData.properties?.forecast;
    if (!forecastUrl) {
      return {
        content: [
          {
            type: "text",
            text: "Failed to get forecast URL from grid point data",
          },
        ],
      };
    }

    // Get forecast data
    const forecastData = await makeNWSRequest<ForecastResponse>(forecastUrl);
    if (!forecastData) {
      return {
        content: [
          {
            type: "text",
            text: "Failed to retrieve forecast data",
          },
        ],
      };
    }

    const periods = forecastData.properties?.periods || [];
    if (periods.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No forecast periods available",
          },
        ],
      };
    }

    // Format forecast periods
    const formattedForecast = periods.map((period: ForecastPeriod) =>
      [
        `${period.name || "Unknown"}:`,
        `Temperature: ${period.temperature || "Unknown"}°${period.temperatureUnit || "F"}`,
        `Wind: ${period.windSpeed || "Unknown"} ${period.windDirection || ""}`,
        `${period.shortForecast || "No forecast available"}`,
        "---",
      ].join("\n"),
    );

    const forecastText = `Forecast for ${latitude}, ${longitude}:\n\n${formattedForecast.join("\n")}`;

    return {
      content: [
        {
          type: "text",
          text: forecastText,
        },
      ],
    };
  },
);

// Register new mock weather tool
server.tool(
  "get-current-weather",
  "Get current weather for a city (mock data)",
  {
    city: z.string().describe("Name of the city to get weather for"),
  },
  async ({ city }: { city: string }) => {
    try {
      const weatherData = generateMockWeatherData(city);
      const formattedWeather = formatMockWeatherData(weatherData);

      return {
        content: [
          {
            type: "text",
            text: `Current weather for ${city}:\n\n${formattedWeather}`,
          },
        ],
      };
    } catch (error) {
      console.error("Error getting mock weather data:", error);
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve mock weather data for ${city}`,
          },
        ],
      };
    }
  },
);

// Register a tool to get weather for multiple cities
server.tool(
  "get-multiple-city-weather",
  "Get current weather for multiple cities (mock data)",
  {
    cities: z.array(z.string()).describe("Array of city names to get weather for"),
  },
  async ({ cities }: { cities: string[] }) => {
    try {
      const weatherReports = cities.map((city: string) => {
        const weatherData = generateMockWeatherData(city);
        return formatMockWeatherData(weatherData);
      });

      const combinedReport = "Weather Report for Multiple Cities:\n\n" + weatherReports.join("\n\n================\n\n");

      return {
        content: [
          {
            type: "text",
            text: combinedReport,
          },
        ],
      };
    } catch (error) {
      console.error("Error getting mock weather data for multiple cities:", error);
      return {
        content: [
          {
            type: "text",
            text: "Failed to retrieve mock weather data for multiple cities",
          },
        ],
      };
    }
  },
);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});