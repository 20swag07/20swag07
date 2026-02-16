# AI Flight & Hotel Finder - PRD

## Overview
AI-powered flight and hotel search app that finds the cheapest tickets worldwide. Users search airports, pick dates via calendar, and get results with direct booking links to airline websites.

## Tech Stack
- **Frontend**: React Native Expo (SDK 54), expo-router, lucide-react-native
- **Backend**: FastAPI, MongoDB (motor), emergentintegrations (OpenAI gpt-4.1)
- **AI Model**: OpenAI gpt-4.1 via Emergent LLM Key

## Features (v2)
1. **Airport Search** - Instant client-side filtering by code (JFK), city (New York), or country (United States)
2. **Calendar Date Picker** - Custom modal calendar for departure/return dates with minDate validation
3. **Trip Type** - One-way or Round Trip toggle
4. **AI Flight Search** - Scans all airlines, returns 8-12 results sorted by price
5. **Round Trip Support** - Shows outbound + return flights with leg toggle
6. **Direct Booking URLs** - Links to airline's own booking page (Delta, United, JetBlue, American, Spirit, etc.)
7. **Hotel Search** - Across Hotels.com, Expedia, Agoda, Booking.com, Hostelworld, Trivago
8. **Animated Loading** - Cycling text messages showing search progress
9. **Search History** - MongoDB-stored search history with clear option

## API Endpoints
- `GET /api/airports/search?q=` - Airport autocomplete
- `GET /api/airports` - All airports
- `POST /api/flights/search` - AI flight search (supports one_way & round_trip)
- `POST /api/hotels/search` - AI hotel search
- `GET /api/searches` - Search history
- `DELETE /api/searches` - Clear history

## Pages
- `/(tabs)/index` - Search screen (airport inputs, calendar, trip type, passengers, hotel toggle)
- `/(tabs)/history` - Search history
- `/results` - Flight & hotel results with booking links
