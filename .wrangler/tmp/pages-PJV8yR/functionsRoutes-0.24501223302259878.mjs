import { onRequestGet as __api_whatsapp_webhook_ts_onRequestGet } from "/Users/dilukshfernando/dhafra-water-ledger/functions/api/whatsapp/webhook.ts"
import { onRequestPost as __api_whatsapp_webhook_ts_onRequestPost } from "/Users/dilukshfernando/dhafra-water-ledger/functions/api/whatsapp/webhook.ts"
import { onRequestGet as __api_weather_ts_onRequestGet } from "/Users/dilukshfernando/dhafra-water-ledger/functions/api/weather.ts"

export const routes = [
    {
      routePath: "/api/whatsapp/webhook",
      mountPath: "/api/whatsapp",
      method: "GET",
      middlewares: [],
      modules: [__api_whatsapp_webhook_ts_onRequestGet],
    },
  {
      routePath: "/api/whatsapp/webhook",
      mountPath: "/api/whatsapp",
      method: "POST",
      middlewares: [],
      modules: [__api_whatsapp_webhook_ts_onRequestPost],
    },
  {
      routePath: "/api/weather",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_weather_ts_onRequestGet],
    },
  ]