# AI Flight & Hotel Finder - PRD

## Overview
AI-powered flight and hotel search app that performs deep searches across all airlines and booking platforms worldwide. Finds the cheapest tickets and provides **real, working deep links** to aggregator booking sites (Skyscanner, Google Flights, Kayak, Trip.com, Momondo) with the route pre-selected.

## Tech Stack
- **Frontend**: React Native Expo (SDK 54), expo-router, lucide-react-native
- **Backend**: FastAPI, MongoDB (motor), emergentintegrations (OpenAI gpt-4.1)
- **AI Model**: OpenAI gpt-4.1 via Emergent LLM Key

## Critical Fix (v4): Real Booking URLs
- **BEFORE**: AI-generated fake airline URLs → broken links, 404 pages
- **AFTER**: Server-side generated REAL aggregator URLs using `_build_booking_links()`:
  - **Skyscanner** (primary): `skyscanner.com/transport/flights/ORIGIN/DEST/YYMMDD/`
  - **Google Flights**: `google.com/travel/flights?q=flights+from+ORIGIN+to+DEST+on+DATE`
  - **Kayak**: `kayak.com/flights/ORIGIN-DEST/DATE?sort=price_a`
  - **Trip.com**: `trip.com/flights/city-to-city/tickets-ORIGIN-DEST`
  - **Momondo**: `momondo.com/flight-search/ORIGIN-DEST/DATE?sort=price_a`
- All URLs include: airport codes, dates, passenger count, cabin class
- Users land on real booking site with route already pre-selected

## Features (v4)
1. **Global Airport Database** - 337+ airports with IATA & ICAO codes
2. **Instant Airport Autocomplete** - Client-side filtering by code, city, country
3. **Calendar Date Picker** - Modal calendar for departure/return dates
4. **Trip Type** - One-way or Round Trip toggle
5. **Regional Booking Awareness** - 28 countries' local airlines
6. **Real Booking Links** - 5 working aggregator platforms per flight, 4 per hotel
7. **"More Booking Options"** - Expandable list showing all 5 platforms with color-coded dots
8. **Save/Favorite Tickets** - Heart icon saves flights/hotels to MongoDB
9. **Saved Tickets Tab** - View, book from, or remove saved tickets
10. **3-Tab Navigation** - Search, Saved, History
11. **Animated Loading** - Cycling text messages during search
12. **Round Trip Support** - Outbound + return flights with leg toggle

## Hotel Booking Links
- Booking.com (primary)
- Hotels.com
- Expedia
- Agoda

## API Endpoints
- `GET /api/airports` - Full airport database
- `GET /api/airports/search?q=` - Airport autocomplete
- `POST /api/flights/search` - AI flight search (returns flights + booking_links)
- `POST /api/hotels/search` - AI hotel search (returns hotels + booking_links)
- `POST /api/saved` - Save a ticket
- `GET /api/saved` - Get saved tickets
- `DELETE /api/saved/{id}` - Remove saved ticket
- `DELETE /api/saved` - Clear all saved
- `GET /api/searches` - Search history
- `DELETE /api/searches` - Clear history

## Pages
- `/(tabs)/index` - Search screen
- `/(tabs)/saved` - Saved tickets
- `/(tabs)/history` - Search history
- `/results` - Flight & hotel results with booking links
