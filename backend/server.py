from fastapi import FastAPI, APIRouter, Query, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
from urllib.parse import quote
from amadeus import Client, ResponseError

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Amadeus API client setup
AMADEUS_CLIENT_ID = os.environ.get('AMADEUS_CLIENT_ID', '')
AMADEUS_CLIENT_SECRET = os.environ.get('AMADEUS_CLIENT_SECRET', '')
AMADEUS_HOSTNAME = os.environ.get('AMADEUS_HOSTNAME', 'test')

amadeus_client = None
if AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET:
    try:
        amadeus_client = Client(
            client_id=AMADEUS_CLIENT_ID,
            client_secret=AMADEUS_CLIENT_SECRET,
            hostname=AMADEUS_HOSTNAME,
            log_level='silent'
        )
        logging.info("Amadeus API client initialized successfully")
    except Exception as e:
        logging.error(f"Failed to initialize Amadeus client: {e}")

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

with open(ROOT_DIR / 'airports.json', 'r') as f:
    AIRPORTS = json.load(f)

AIRPORT_BY_CODE = {a['code']: a for a in AIRPORTS}

# Airline code to name mapping
AIRLINE_NAMES = {
    'AA': 'American Airlines', 'DL': 'Delta Air Lines', 'UA': 'United Airlines',
    'WN': 'Southwest Airlines', 'B6': 'JetBlue Airways', 'AS': 'Alaska Airlines',
    'NK': 'Spirit Airlines', 'F9': 'Frontier Airlines', 'G4': 'Allegiant Air',
    'HA': 'Hawaiian Airlines', 'SY': 'Sun Country Airlines',
    'BA': 'British Airways', 'AF': 'Air France', 'LH': 'Lufthansa',
    'KL': 'KLM Royal Dutch', 'IB': 'Iberia', 'AY': 'Finnair',
    'SK': 'SAS Scandinavian', 'DY': 'Norwegian', 'U2': 'easyJet',
    'FR': 'Ryanair', 'W6': 'Wizz Air', 'VY': 'Vueling',
    'EK': 'Emirates', 'QR': 'Qatar Airways', 'EY': 'Etihad Airways',
    'TK': 'Turkish Airlines', 'SQ': 'Singapore Airlines', 'CX': 'Cathay Pacific',
    'JL': 'Japan Airlines', 'NH': 'ANA', 'OZ': 'Asiana Airlines',
    'KE': 'Korean Air', 'CI': 'China Airlines', 'BR': 'EVA Air',
    'MH': 'Malaysia Airlines', 'TG': 'Thai Airways', 'GA': 'Garuda Indonesia',
    'QF': 'Qantas', 'NZ': 'Air New Zealand', 'VA': 'Virgin Australia',
    'AC': 'Air Canada', 'WS': 'WestJet', 'AM': 'Aeromexico',
    'LA': 'LATAM Airlines', 'AV': 'Avianca', 'CM': 'Copa Airlines',
    'SA': 'South African Airways', 'ET': 'Ethiopian Airlines', 'MS': 'EgyptAir',
    'AI': 'Air India', '6E': 'IndiGo', 'SG': 'SpiceJet',
    'CA': 'Air China', 'MU': 'China Eastern', 'CZ': 'China Southern',
    'HU': 'Hainan Airlines', 'LX': 'Swiss International', 'OS': 'Austrian Airlines',
    'SN': 'Brussels Airlines', 'TP': 'TAP Air Portugal', 'AZ': 'ITA Airways',
    'EI': 'Aer Lingus', 'LO': 'LOT Polish', 'OK': 'Czech Airlines',
    'PS': 'Ukraine International', 'FZ': 'flydubai', 'WY': 'Oman Air',
    'GF': 'Gulf Air', 'KU': 'Kuwait Airways', 'SV': 'Saudia',
    'UL': 'SriLankan Airlines', 'PK': 'Pakistan International', 'BG': 'Biman Bangladesh',
    'VS': 'Virgin Atlantic', 'LY': 'El Al', 'PR': 'Philippine Airlines',
    '5J': 'Cebu Pacific', 'VN': 'Vietnam Airlines', 'QV': 'Lao Airlines',
    'BI': 'Royal Brunei', 'RJ': 'Royal Jordanian', 'J2': 'Azerbaijan Airlines',
}


def _build_booking_links(from_code: str, to_code: str, date: str, passengers: int, return_date: str = None) -> dict:
    """Build booking URLs for various travel sites."""
    ret = ('/' + return_date) if return_date else ''
    
    links = {
        "google_flights": f"https://www.google.com/travel/flights?q=flights+from+{from_code}+to+{to_code}+on+{date}+{passengers}+passenger+economy&curr=USD",
        "kayak": f"https://www.kayak.com/flights/{from_code}-{to_code}/{date}{ret}?sort=price_a&adults={passengers}",
        "momondo": f"https://www.momondo.com/flight-search/{from_code}-{to_code}/{date}{ret}?sort=price_a&adults={passengers}",
        "expedia": f"https://www.expedia.com/Flights-Search?leg1=from:{from_code},to:{to_code},departure:{date}TANYT&passengers=adults:{passengers}&options=sortby:price",
        "trip_com": f"https://www.trip.com/flights/{from_code.lower()}-to-{to_code.lower()}/tickets-{from_code.lower()}-{to_code.lower()}?dcity={from_code}&acity={to_code}&ddate={date}&flighttype={'roundtrip' if return_date else 'oneway'}&class=y&quantity={passengers}",
    }
    
    return links


def _parse_duration(duration_str: str) -> str:
    """Convert ISO 8601 duration (PT2H30M) to readable format (2h 30m)."""
    if not duration_str:
        return "N/A"
    
    hours = 0
    minutes = 0
    
    # Remove PT prefix
    duration = duration_str.replace("PT", "")
    
    if "H" in duration:
        parts = duration.split("H")
        hours = int(parts[0])
        duration = parts[1] if len(parts) > 1 else ""
    
    if "M" in duration:
        minutes = int(duration.replace("M", ""))
    
    if hours and minutes:
        return f"{hours}h {minutes}m"
    elif hours:
        return f"{hours}h"
    elif minutes:
        return f"{minutes}m"
    return "N/A"


def _format_time(datetime_str: str) -> str:
    """Extract time from ISO datetime string."""
    if not datetime_str:
        return "N/A"
    try:
        if "T" in datetime_str:
            return datetime_str.split("T")[1][:5]
        return datetime_str[:5]
    except:
        return "N/A"


def _transform_amadeus_flight(offer: dict, booking_links: dict) -> dict:
    """Transform Amadeus flight offer to our frontend format."""
    try:
        # Get first itinerary
        itinerary = offer.get('itineraries', [{}])[0]
        segments = itinerary.get('segments', [])
        
        if not segments:
            return None
        
        first_segment = segments[0]
        last_segment = segments[-1]
        
        # Get airline info
        airline_code = offer.get('validatingAirlineCodes', [''])[0] or first_segment.get('carrierCode', 'XX')
        airline_name = AIRLINE_NAMES.get(airline_code, f"{airline_code} Airlines")
        
        # Get pricing
        price_info = offer.get('price', {})
        price = float(price_info.get('grandTotal', price_info.get('total', 0)))
        currency = price_info.get('currency', 'USD')
        
        # Calculate stops
        stops = len(segments) - 1
        stop_cities = []
        if stops > 0:
            for seg in segments[:-1]:
                arrival = seg.get('arrival', {})
                stop_code = arrival.get('iataCode', '')
                if stop_code:
                    stop_cities.append(stop_code)
        
        # Get baggage info
        traveler_pricings = offer.get('travelerPricings', [{}])
        fare_details = traveler_pricings[0].get('fareDetailsBySegment', [{}]) if traveler_pricings else [{}]
        cabin_class = fare_details[0].get('cabin', 'ECONOMY').lower() if fare_details else 'economy'
        
        # Check included baggage
        included_bags = fare_details[0].get('includedCheckedBags', {}) if fare_details else {}
        bag_quantity = included_bags.get('quantity', 0)
        bag_weight = included_bags.get('weight')
        
        if bag_quantity > 0:
            baggage = f"{bag_quantity} checked bag included"
        elif bag_weight:
            baggage = f"{bag_weight}kg baggage included"
        else:
            baggage = "Carry-on only"
        
        flight = {
            "airline": airline_name,
            "airline_code": airline_code,
            "flight_number": f"{first_segment.get('carrierCode', 'XX')}{first_segment.get('number', '0000')}",
            "departure_time": _format_time(first_segment.get('departure', {}).get('at', '')),
            "arrival_time": _format_time(last_segment.get('arrival', {}).get('at', '')),
            "duration": _parse_duration(itinerary.get('duration', '')),
            "stops": stops,
            "stop_cities": stop_cities,
            "price": round(price, 2),
            "currency": currency,
            "cabin_class": cabin_class,
            "aircraft": first_segment.get('aircraft', {}).get('code', 'N/A'),
            "departure_airport": first_segment.get('departure', {}).get('iataCode', ''),
            "arrival_airport": last_segment.get('arrival', {}).get('iataCode', ''),
            "baggage": baggage,
            "refundable": False,  # Amadeus test data doesn't include this
            "booking_links": booking_links,
            "booking_url": booking_links.get("kayak", booking_links.get("google_flights", "")),
            "primary_platform": "kayak",
            "amadeus_offer_id": offer.get('id', ''),
            "source": "amadeus",
            "leg": "outbound",
        }
        
        return flight
    except Exception as e:
        logger.error(f"Error transforming Amadeus flight: {e}")
        return None


class FlightSearchRequest(BaseModel):
    from_airport: str
    to_airport: str
    departure_date: str
    return_date: Optional[str] = None
    passengers: int = 1
    cabin_class: str = "economy"
    include_hotels: bool = False
    trip_type: str = "one_way"

class HotelSearchRequest(BaseModel):
    city: str
    check_in: str
    check_out: str
    guests: int = 1

class SaveTicketRequest(BaseModel):
    ticket_type: str
    data: dict

class SearchRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_airport: str
    to_airport: str
    departure_date: str
    return_date: Optional[str] = None
    passengers: int
    trip_type: str = "one_way"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@api_router.get("/")
async def root():
    return {"message": "AI Flight & Hotel Finder API", "amadeus_enabled": amadeus_client is not None}

@api_router.get("/airports")
async def get_all_airports():
    return AIRPORTS

@api_router.get("/airports/search")
async def search_airports(q: str = Query("", min_length=1)):
    query = q.lower().strip()
    results = []
    for a in AIRPORTS:
        if a["code"].lower() == query or a.get("icao", "").lower() == query:
            results.append(a)
    for a in AIRPORTS:
        if a in results:
            continue
        if (query in a["code"].lower() or query in a["name"].lower()
            or query in a["city"].lower() or query in a["country"].lower()
            or query in a.get("icao", "").lower()):
            results.append(a)
    return results[:20]


@api_router.post("/flights/search")
async def search_flights(req: FlightSearchRequest):
    logger.info(f"Flight search: {req.from_airport} -> {req.to_airport} on {req.departure_date}")
    
    # Save search to history
    search_record = SearchRecord(
        from_airport=req.from_airport, to_airport=req.to_airport,
        departure_date=req.departure_date, return_date=req.return_date,
        passengers=req.passengers, trip_type=req.trip_type,
    )
    await db.search_history.insert_one({
        "id": search_record.id, "from_airport": search_record.from_airport,
        "to_airport": search_record.to_airport, "departure_date": search_record.departure_date,
        "return_date": search_record.return_date, "passengers": search_record.passengers,
        "trip_type": search_record.trip_type, "created_at": search_record.created_at,
    })
    
    # Build booking links
    is_round_trip = req.trip_type == "round_trip" and req.return_date
    booking_links = _build_booking_links(
        req.from_airport, req.to_airport, req.departure_date,
        req.passengers, req.return_date if is_round_trip else None
    )
    
    if not amadeus_client:
        logger.error("Amadeus client not initialized")
        return {
            "flights": [],
            "error": "Flight search service not configured. Please check API credentials.",
            "search_id": search_record.id,
            "booking_links": booking_links
        }
    
    try:
        # Search using Amadeus API
        search_params = {
            'originLocationCode': req.from_airport.upper(),
            'destinationLocationCode': req.to_airport.upper(),
            'departureDate': req.departure_date,
            'adults': req.passengers,
            'currencyCode': 'USD',
            'max': 20,  # Maximum results
        }
        
        # Add return date for round trips
        if is_round_trip and req.return_date:
            search_params['returnDate'] = req.return_date
        
        # Add cabin class
        cabin_map = {
            'economy': 'ECONOMY',
            'premium_economy': 'PREMIUM_ECONOMY', 
            'business': 'BUSINESS',
            'first': 'FIRST'
        }
        # Note: Amadeus test environment may not always filter by cabin class
        
        logger.info(f"Amadeus search params: {search_params}")
        
        response = amadeus_client.shopping.flight_offers_search.get(**search_params)
        
        flight_offers = response.data if hasattr(response, 'data') else []
        logger.info(f"Amadeus returned {len(flight_offers)} flight offers")
        
        flights = []
        for offer in flight_offers:
            flight = _transform_amadeus_flight(offer, booking_links)
            if flight:
                flights.append(flight)
        
        # Sort by price
        flights.sort(key=lambda x: x.get('price', 999999))
        
        # Handle round trip - separate outbound and return flights
        if is_round_trip:
            outbound_flights = []
            return_flights = []
            
            for offer in flight_offers:
                itineraries = offer.get('itineraries', [])
                
                # First itinerary is outbound
                if len(itineraries) >= 1:
                    outbound = _transform_amadeus_flight({**offer, 'itineraries': [itineraries[0]]}, booking_links)
                    if outbound:
                        outbound['leg'] = 'outbound'
                        outbound_flights.append(outbound)
                
                # Second itinerary is return (if exists)
                if len(itineraries) >= 2:
                    return_offer = {**offer, 'itineraries': [itineraries[1]]}
                    return_flight = _transform_amadeus_flight(return_offer, booking_links)
                    if return_flight:
                        return_flight['leg'] = 'return'
                        return_flight['departure_airport'] = req.to_airport
                        return_flight['arrival_airport'] = req.from_airport
                        return_flights.append(return_flight)
            
            flights = outbound_flights + return_flights
        
        return {
            "flights": flights,
            "search_id": search_record.id,
            "booking_links": booking_links,
            "source": "amadeus",
            "total_offers": len(flight_offers)
        }
        
    except ResponseError as e:
        logger.error(f"Amadeus API error: {e}")
        error_detail = str(e)
        
        # Check for common Amadeus test environment limitations
        if "INVALID CITY" in str(e).upper() or "CITY NOT FOUND" in str(e).upper():
            error_detail = f"Route {req.from_airport} to {req.to_airport} is not available in the test environment. Try popular routes like JFK-LAX, MAD-ATH, or LHR-CDG."
        elif "NO FARE" in str(e).upper():
            error_detail = "No flights found for this route and date. Try different dates or airports."
        
        return {
            "flights": [],
            "error": error_detail,
            "search_id": search_record.id,
            "booking_links": booking_links
        }
    except Exception as e:
        logger.error(f"Flight search error: {e}")
        return {
            "flights": [],
            "error": f"Search failed: {str(e)}",
            "search_id": search_record.id,
            "booking_links": booking_links
        }


@api_router.post("/hotels/search")
async def search_hotels(req: HotelSearchRequest):
    logger.info(f"Hotel search: {req.city}, {req.check_in} to {req.check_out}")
    
    city_encoded = quote(req.city)
    
    hotel_booking_links = {
        "booking_com": f"https://www.booking.com/searchresults.html?ss={city_encoded}&checkin={req.check_in}&checkout={req.check_out}&group_adults={req.guests}&no_rooms=1&order=price",
        "hotels_com": f"https://www.hotels.com/search.do?q-destination={city_encoded}&q-check-in={req.check_in}&q-check-out={req.check_out}&q-rooms=1&q-room-0-adults={req.guests}",
        "expedia": f"https://www.expedia.com/Hotel-Search?destination={city_encoded}&startDate={req.check_in}&endDate={req.check_out}&rooms=1&adults={req.guests}&sort=PRICE_LOW_TO_HIGH",
        "agoda": f"https://www.agoda.com/search?city={city_encoded}&checkIn={req.check_in}&checkOut={req.check_out}&rooms=1&adults={req.guests}&sort=priceLowToHigh",
    }
    
    # For now, return booking links directly - hotel search can be added later
    # The Amadeus Hotel API requires separate setup
    return {
        "hotels": [],
        "booking_links": hotel_booking_links,
        "message": "Use the booking links to search for hotels on popular platforms"
    }


# ---- Saved Tickets ----
@api_router.post("/saved")
async def save_ticket(req: SaveTicketRequest):
    ticket_id = str(uuid.uuid4())
    doc = {
        "id": ticket_id,
        "ticket_type": req.ticket_type,
        "data": req.data,
        "saved_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.saved_tickets.insert_one(doc)
    return {"id": ticket_id, "message": "Ticket saved"}

@api_router.get("/saved")
async def get_saved_tickets():
    tickets = await db.saved_tickets.find({}, {"_id": 0}).sort("saved_at", -1).to_list(50)
    return tickets

@api_router.delete("/saved/{ticket_id}")
async def delete_saved_ticket(ticket_id: str):
    await db.saved_tickets.delete_one({"id": ticket_id})
    return {"message": "Ticket removed"}

@api_router.delete("/saved")
async def clear_saved_tickets():
    await db.saved_tickets.delete_many({})
    return {"message": "All saved tickets cleared"}


# ---- Search History ----
@api_router.get("/searches")
async def get_search_history():
    searches = await db.search_history.find({}, {"_id": 0}).sort("created_at", -1).to_list(20)
    return searches

@api_router.delete("/searches")
async def clear_search_history():
    await db.search_history.delete_many({})
    return {"message": "History cleared"}


app.include_router(api_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
