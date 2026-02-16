# AI Flight & Hotel Finder - PRD

## Overview
AI-powered flight and hotel search app that performs deep searches across all airlines and booking platforms worldwide. Finds the cheapest tickets and provides direct deep links to airline booking pages with the specific flight pre-selected.

## Tech Stack
- **Frontend**: React Native Expo (SDK 54), expo-router, lucide-react-native
- **Backend**: FastAPI, MongoDB (motor), emergentintegrations (OpenAI gpt-4.1)
- **AI Model**: OpenAI gpt-4.1 via Emergent LLM Key

## Features (v3)
1. **Global Airport Database** - 337+ airports worldwide with IATA & ICAO codes
2. **Instant Airport Autocomplete** - Client-side filtering by code, city, country, IATA or ICAO
3. **Calendar Date Picker** - Custom modal calendar for departure/return dates
4. **Trip Type** - One-way or Round Trip toggle
5. **Regional Booking Awareness** - Detects departure/arrival country and prioritizes local airlines (e.g., Norwegian/SAS/Wideroe for Norway routes)
6. **Deep Multi-Site Search** - AI searches across 28+ countries' regional airlines + international aggregators
7. **Airline Deep Links** - Booking URLs go directly to airline's booking page with route/date/passengers pre-filled (Delta, United, JetBlue, Norwegian, SAS, Wideroe, Ryanair, easyJet, etc.)
8. **Round Trip Support** - Shows outbound + return flights with leg toggle
9. **Hotel Search** - Across Booking.com, Hotels.com, Expedia, Agoda, Hostelworld, Trivago with deep links to specific hotel pages
10. **Animated Loading** - Cycling text messages showing search progress
11. **Search History** - MongoDB-stored with clear option

## Regional Airline Coverage (28 countries)
Norway, Sweden, Denmark, Finland, Iceland, UK, Ireland, Germany, France, Spain, Italy, Netherlands, Turkey, UAE, Qatar, India, Japan, South Korea, Thailand, Singapore, Malaysia, Indonesia, Australia, New Zealand, Brazil, Mexico, Canada, United States, South Africa, Kenya, Egypt, Morocco, Saudi Arabia, China, Philippines, Vietnam

## API Endpoints
- `GET /api/airports` - Full airport database (337+ airports)
- `GET /api/airports/search?q=` - Airport autocomplete (IATA, ICAO, city, country)
- `POST /api/flights/search` - AI deep flight search with regional awareness
- `POST /api/hotels/search` - AI multi-platform hotel search
- `GET /api/searches` - Search history
- `DELETE /api/searches` - Clear history

## Pages
- `/(tabs)/index` - Search screen
- `/(tabs)/history` - Search history
- `/results` - Flight & hotel results with deep links
