// 导入MCP服务器相关模块，用于创建和运行模型上下文协议服务器
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
// 导入标准输入输出传输模块，用于服务器的通信方式
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
// 导入zod库，用于数据验证和类型定义
import { z } from "zod";

// 美国国家气象局(NWS)API的基础地址
const NWS_API_BASE = "https://api.weather.gov";
// 请求头中使用的用户代理信息，部分API要求提供
const USER_AGENT = "weather-app/1.0";

/**
 * 辅助函数：向NWS API发送请求并处理响应
 * @param url 请求的URL地址
 * @returns 解析后的JSON数据或null（请求失败时）
 */
async function makeNWSRequest<T>(url: string): Promise<T | null> {
  // 构建请求头，包含用户代理和接受的数据类型
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/geo+json",
  };

  try {
    // 发送请求
    const response = await fetch(url, { headers });
    // 检查响应状态，非2xx状态码视为错误
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    // 解析JSON并返回，类型为泛型T
    return (await response.json()) as T;
  } catch (error) {
    // 捕获并打印错误，返回null表示失败
    console.error("Error making NWS request:", error);
    return null;
  }
}

/**
 * 天气预警要素接口
 * 定义了从NWS API返回的预警数据结构
 */
interface AlertFeature {
  properties: {
    event?: string;       // 预警事件类型
    areaDesc?: string;    // 受影响区域描述
    severity?: string;    // 严重程度
    status?: string;      // 预警状态
    headline?: string;    // 预警标题
  };
}

/**
 * 格式化预警数据为可读文本
 * @param feature 预警要素数据
 * @returns 格式化后的字符串
 */
function formatAlert(feature: AlertFeature): string {
  const props = feature.properties;
  // 拼接预警信息的各个字段，使用默认值处理可能的undefined
  return [
    `Event: ${props.event || "Unknown"}`,
    `Area: ${props.areaDesc || "Unknown"}`,
    `Severity: ${props.severity || "Unknown"}`,
    `Status: ${props.status || "Unknown"}`,
    `Headline: ${props.headline || "No headline"}`,
    "---",  // 分隔线，用于区分不同预警
  ].join("\n");  // 用换行符连接所有行
}

/**
 * 预报时段接口
 * 定义了天气预报中每个时段的数据结构
 */
interface ForecastPeriod {
  name?: string;            // 时段名称（如"今天白天"）
  temperature?: number;     // 温度
  temperatureUnit?: string; // 温度单位
  windSpeed?: string;       // 风速
  windDirection?: string;   // 风向
  shortForecast?: string;   // 简短预报描述
}

/**
 * 预警响应接口
 * 定义了从NWS API获取预警数据的整体结构
 */
interface AlertsResponse {
  features: AlertFeature[];  // 预警要素数组
}

/**
 * 坐标点响应接口
 * 定义了从NWS API获取坐标点信息的结构
 */
interface PointsResponse {
  properties: {
    forecast?: string;  // 该坐标对应的预报数据URL
  };
}

/**
 * 预报响应接口
 * 定义了从NWS API获取预报数据的整体结构
 */
interface ForecastResponse {
  properties: {
    periods: ForecastPeriod[];  // 预报时段数组
  };
}

/**
 * 模拟天气数据接口
 * 定义了模拟天气数据的结构
 */
interface MockWeatherData {
  city: string;           // 城市名
  country: string;        // 国家
  temperature: number;    // 温度
  feelsLike: number;      // 体感温度
  humidity: number;       // 湿度
  pressure: number;       // 气压
  windSpeed: number;      // 风速
  windDirection: string;  // 风向
  condition: string;      // 天气状况
  visibility: number;     // 能见度
  uvIndex: number;        // 紫外线指数
  sunrise: string;        // 日出时间
  sunset: string;         // 日落时间
}

/**
 * 生成模拟天气数据
 * @param city 城市名
 * @returns 模拟的天气数据对象
 */
function generateMockWeatherData(city: string): MockWeatherData {
  // 预定义的几个城市的模拟数据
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

  // 如果指定城市有预定义数据则使用，否则默认使用纽约的数据
  const baseData = mockCities[city] || mockCities["New York"];
  
  // 确保返回完整的MockWeatherData对象，处理可能缺失的字段
  return {
    ...baseData,
    temperature: baseData.temperature || 20,
    feelsLike: baseData.feelsLike || 20,
    humidity: baseData.humidity || 50,
    pressure: baseData.pressure || 1013,
    windSpeed: baseData.windSpeed || 10,
  } as MockWeatherData;
}

/**
 * 格式化模拟天气数据为可读文本
 * @param weather 模拟天气数据对象
 * @returns 格式化后的字符串
 */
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
  ].join("\n");  // 用换行符连接所有行
}

// 创建MCP服务器实例，指定服务名称和版本
const server = new McpServer({
  name: "weather",
  version: "1.0.0",
});

/**
 * 注册"get-alerts"工具
 * 功能：获取指定美国州的天气预警信息
 */
server.tool(
  "get-alerts",  // 工具名称，用于调用
  "Get weather alerts for a state",  // 工具描述
  {
    // 参数定义：州代码（2个字母），使用zod验证
    state: z.string().length(2).describe("Two-letter state code (e.g. CA, NY)"),
  },
  // 工具实现函数
  async ({ state }: { state: string }) => {
    // 将州代码转为大写（统一格式）
    const stateCode = state.toUpperCase();
    // 构建获取预警信息的API URL
    const alertsUrl = `${NWS_API_BASE}/alerts?area=${stateCode}`;
    // 调用NWS API获取预警数据
    const alertsData = await makeNWSRequest<AlertsResponse>(alertsUrl);

    // 处理API调用失败的情况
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

    // 提取预警要素数组（默认空数组）
    const features = alertsData.features || [];
    // 处理无预警信息的情况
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

    // 格式化所有预警信息
    const formattedAlerts = features.map(formatAlert);
    // 组合成最终的响应文本
    const alertsText = `Active alerts for ${stateCode}:\n\n${formattedAlerts.join("\n")}`;

    // 返回格式化后的预警信息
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

/**
 * 注册"get-forecast"工具
 * 功能：根据经纬度获取天气预报
 */
server.tool(
  "get-forecast",  // 工具名称
  "Get weather forecast for a location",  // 工具描述
  {
    // 参数定义：纬度（-90到90之间）
    latitude: z.number().min(-90).max(90).describe("Latitude of the location"),
    // 参数定义：经度（-180到180之间）
    longitude: z
      .number()
      .min(-180)
      .max(180)
      .describe("Longitude of the location"),
  },
  // 工具实现函数
  async ({ latitude, longitude }: { latitude: number; longitude: number }) => {
    // 构建获取坐标点信息的API URL（保留4位小数）
    const pointsUrl = `${NWS_API_BASE}/points/${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    // 调用API获取坐标点数据（包含预报数据的URL）
    const pointsData = await makeNWSRequest<PointsResponse>(pointsUrl);

    // 处理坐标点数据获取失败的情况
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

    // 提取预报数据的URL
    const forecastUrl = pointsData.properties?.forecast;
    // 处理没有预报URL的情况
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

    // 调用API获取预报数据
    const forecastData = await makeNWSRequest<ForecastResponse>(forecastUrl);
    // 处理预报数据获取失败的情况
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

    // 提取预报时段数组（默认空数组）
    const periods = forecastData.properties?.periods || [];
    // 处理没有预报时段的情况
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

    // 格式化所有预报时段
    const formattedForecast = periods.map((period: ForecastPeriod) =>
      [
        `${period.name || "Unknown"}:`,
        `Temperature: ${period.temperature || "Unknown"}°${period.temperatureUnit || "F"}`,
        `Wind: ${period.windSpeed || "Unknown"} ${period.windDirection || ""}`,
        `${period.shortForecast || "No forecast available"}`,
        "---",  // 分隔线
      ].join("\n"),
    );

    // 组合成最终的响应文本
    const forecastText = `Forecast for ${latitude}, ${longitude}:\n\n${formattedForecast.join("\n")}`;

    // 返回格式化后的预报信息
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

/**
 * 注册"get-current-weather"工具
 * 功能：获取指定城市的模拟当前天气
 */
server.tool(
  "get-current-weather",  // 工具名称
  "Get current weather for a city (mock data)",  // 工具描述
  {
    // 参数定义：城市名称
    city: z.string().describe("Name of the city to get weather for"),
  },
  // 工具实现函数
  async ({ city }: { city: string }) => {
    try {
      // 生成该城市的模拟天气数据
      const weatherData = generateMockWeatherData(city);
      // 格式化天气数据
      const formattedWeather = formatMockWeatherData(weatherData);

      // 返回格式化后的天气信息
      return {
        content: [
          {
            type: "text",
            text: `Current weather for ${city}:\n\n${formattedWeather}`,
          },
        ],
      };
    } catch (error) {
      // 处理异常情况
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

/**
 * 注册"get-multiple-city-weather"工具
 * 功能：批量获取多个城市的模拟当前天气
 */
server.tool(
  "get-multiple-city-weather",  // 工具名称
  "Get current weather for multiple cities (mock data)",  // 工具描述
  {
    // 参数定义：城市名称数组
    cities: z.array(z.string()).describe("Array of city names to get weather for"),
  },
  // 工具实现函数
  async ({ cities }: { cities: string[] }) => {
    try {
      // 为每个城市生成并格式化天气数据
      const weatherReports = cities.map((city: string) => {
        const weatherData = generateMockWeatherData(city);
        return formatMockWeatherData(weatherData);
      });

      // 组合所有城市的天气报告
      const combinedReport = "Weather Report for Multiple Cities:\n\n" + weatherReports.join("\n\n================\n\n");

      // 返回综合报告
      return {
        content: [
          {
            type: "text",
            text: combinedReport,
          },
        ],
      };
    } catch (error) {
      // 处理异常情况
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

/**
 * 主函数：启动MCP服务器
 */
async function main() {
  console.error("Initializing Weather MCP Server...");
  // 创建标准输入输出传输通道
  const transport = new StdioServerTransport();
  console.error("Connecting server to transport...");
  // 将服务器连接到传输通道
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio");
}

// 执行主函数并处理可能的错误
main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);  // 发生致命错误时退出程序
});