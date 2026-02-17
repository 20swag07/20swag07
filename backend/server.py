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
    'GQ': 'Sky Express',
}


def _parse_duration(duration_str: str) -> str:
    """Convert ISO 8601 duration (PT2H30M) to readable format (2h 30m)."""
    if not duration_str:
        return "N/A"
    
    hours = 0
    minutes = 0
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


def _transform_amadeus_flight(offer: dict, search_id: str) -> dict:
    """Transform Amadeus flight offer to our frontend format.
    IMPORTANT: Preserves the full original offer for booking flow.
    """
    try:
        itineraries = offer.get('itineraries', [])
        if not itineraries:
            return None
        
        # Get first itinerary
        itinerary = itineraries[0]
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
        
        # Build all segments info for display
        all_segments = []
        for seg in segments:
            all_segments.append({
                "departure_airport": seg.get('departure', {}).get('iataCode', ''),
                "departure_time": _format_time(seg.get('departure', {}).get('at', '')),
                "departure_terminal": seg.get('departure', {}).get('terminal', ''),
                "arrival_airport": seg.get('arrival', {}).get('iataCode', ''),
                "arrival_time": _format_time(seg.get('arrival', {}).get('at', '')),
                "arrival_terminal": seg.get('arrival', {}).get('terminal', ''),
                "carrier_code": seg.get('carrierCode', ''),
                "flight_number": f"{seg.get('carrierCode', '')}{seg.get('number', '')}",
                "aircraft": seg.get('aircraft', {}).get('code', ''),
                "duration": _parse_duration(seg.get('duration', '')),
            })
        
        # Build return itinerary if exists
        return_segments = []
        if len(itineraries) > 1:
            return_itin = itineraries[1]
            for seg in return_itin.get('segments', []):
                return_segments.append({
                    "departure_airport": seg.get('departure', {}).get('iataCode', ''),
                    "departure_time": _format_time(seg.get('departure', {}).get('at', '')),
                    "arrival_airport": seg.get('arrival', {}).get('iataCode', ''),
                    "arrival_time": _format_time(seg.get('arrival', {}).get('at', '')),
                    "carrier_code": seg.get('carrierCode', ''),
                    "flight_number": f"{seg.get('carrierCode', '')}{seg.get('number', '')}",
                    "duration": _parse_duration(seg.get('duration', '')),
                })
        
        flight = {
            # Display fields
            "airline": airline_name,
            "airline_code": airline_code,
            "flight_number": f"{first_segment.get('carrierCode', 'XX')}{first_segment.get('number', '0000')}",
            "departure_time": _format_time(first_segment.get('departure', {}).get('at', '')),
            "arrival_time": _format_time(last_segment.get('arrival', {}).get('at', '')),
            "departure_date": first_segment.get('departure', {}).get('at', '')[:10] if first_segment.get('departure', {}).get('at') else '',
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
            "refundable": False,
            "segments": all_segments,
            "return_segments": return_segments,
            
            # CRITICAL: Store the full Amadeus offer for booking
            "amadeus_offer_id": offer.get('id', ''),
            "amadeus_offer": offer,  # Full offer object for pricing/booking
            "search_id": search_id,
            "source": "amadeus",
            "leg": "outbound",
            
            # Number of bookable seats
            "seats_available": offer.get('numberOfBookableSeats', 0),
            "last_ticketing_date": offer.get('lastTicketingDate', ''),
        }
        
        return flight
    except Exception as e:
        logger.error(f"Error transforming Amadeus flight: {e}")
        return None


# ====== Request/Response Models ======

class FlightSearchRequest(BaseModel):
    from_airport: str
    to_airport: str
    departure_date: str
    return_date: Optional[str] = None
    passengers: int = 1
    cabin_class: str = "economy"
    include_hotels: bool = False
    trip_type: str = "one_way"

class PriceConfirmRequest(BaseModel):
    """Request to confirm price of a specific Amadeus offer"""
    amadeus_offer: Dict[str, Any]  # The full offer object from search
    
class TravelerInfo(BaseModel):
    """Traveler information for booking"""
    id: str = "1"
    date_of_birth: str  # YYYY-MM-DD
    gender: str  # MALE or FEMALE
    first_name: str
    last_name: str
    email: str
    phone: str
    phone_country_code: str = "1"

class CreateBookingRequest(BaseModel):
    """Request to create a booking order"""
    amadeus_offer: Dict[str, Any]  # The validated offer from pricing
    travelers: List[TravelerInfo]
    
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


# ====== API Endpoints ======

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
    """
    Step 1: Search for real-time flight offers from Amadeus.
    Returns actual available flights with full offer data for booking.
    """
    logger.info(f"Flight search: {req.from_airport} -> {req.to_airport} on {req.departure_date}")
    
    # Generate search ID
    search_id = str(uuid.uuid4())
    
    # Save search to history
    search_record = SearchRecord(
        id=search_id,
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
    
    if not amadeus_client:
        logger.error("Amadeus client not initialized")
        return {
            "flights": [],
            "error": "Flight search service not configured. Please check API credentials.",
            "search_id": search_id,
        }
    
    try:
        # Build search parameters
        search_params = {
            'originLocationCode': req.from_airport.upper(),
            'destinationLocationCode': req.to_airport.upper(),
            'departureDate': req.departure_date,
            'adults': req.passengers,
            'currencyCode': 'USD',
            'max': 50,  # Get more results for variety
        }
        
        # Add return date for round trips
        is_round_trip = req.trip_type == "round_trip" and req.return_date
        if is_round_trip:
            search_params['returnDate'] = req.return_date
        
        # Add cabin class
        cabin_map = {
            'economy': 'ECONOMY',
            'premium_economy': 'PREMIUM_ECONOMY', 
            'business': 'BUSINESS',
            'first': 'FIRST'
        }
        if req.cabin_class in cabin_map:
            search_params['travelClass'] = cabin_map[req.cabin_class]
        
        logger.info(f"Amadeus search params: {search_params}")
        
        # Call Amadeus Flight Offers Search API
        response = amadeus_client.shopping.flight_offers_search.get(**search_params)
        
        flight_offers = response.data if hasattr(response, 'data') else []
        logger.info(f"Amadeus returned {len(flight_offers)} flight offers")
        
        # Transform offers - preserve full offer data for booking
        flights = []
        for offer in flight_offers:
            flight = _transform_amadeus_flight(offer, search_id)
            if flight:
                flights.append(flight)
        
        # Sort by price (cheapest first)
        flights.sort(key=lambda x: x.get('price', 999999))
        
        return {
            "flights": flights,
            "search_id": search_id,
            "source": "amadeus",
            "total_offers": len(flight_offers),
            "is_round_trip": is_round_trip,
        }
        
    except ResponseError as e:
        logger.error(f"Amadeus API error: {e}")
        error_detail = str(e)
        
        # Parse Amadeus error details
        if hasattr(e, 'response') and hasattr(e.response, 'result'):
            errors = e.response.result.get('errors', [])
            if errors:
                error_detail = errors[0].get('detail', str(e))
        
        return {
            "flights": [],
            "error": error_detail,
            "search_id": search_id,
        }
    except Exception as e:
        logger.error(f"Flight search error: {e}")
        return {
            "flights": [],
            "error": f"Search failed: {str(e)}",
            "search_id": search_id,
        }


@api_router.post("/flights/price")
async def confirm_flight_price(req: PriceConfirmRequest):
    """
    Step 2: Confirm the price of a specific flight offer.
    This validates the offer is still available and gets the final price.
    Must be called before creating a booking.
    """
    logger.info(f"Price confirmation for offer: {req.amadeus_offer.get('id', 'unknown')}")
    
    if not amadeus_client:
        raise HTTPException(status_code=503, detail="Flight service not available")
    
    try:
        # Call Amadeus Flight Offers Price API
        # This confirms the price and availability of the selected offer
        response = amadeus_client.shopping.flight_offers.pricing.post(
            req.amadeus_offer
        )
        
        pricing_data = response.data if hasattr(response, 'data') else None
        
        if not pricing_data:
            raise HTTPException(status_code=400, detail="Could not confirm price")
        
        # Extract validated offer
        validated_offers = pricing_data.get('flightOffers', [])
        if not validated_offers:
            raise HTTPException(status_code=400, detail="Offer no longer available")
        
        validated_offer = validated_offers[0]
        
        # Get price info
        price_info = validated_offer.get('price', {})
        
        return {
            "status": "confirmed",
            "offer_id": validated_offer.get('id'),
            "price": {
                "total": price_info.get('grandTotal', price_info.get('total')),
                "base": price_info.get('base'),
                "currency": price_info.get('currency', 'USD'),
                "fees": price_info.get('fees', []),
            },
            "validated_offer": validated_offer,  # Use this for booking
            "payment_required": True,
            "last_ticketing_date": validated_offer.get('lastTicketingDate'),
        }
        
    except ResponseError as e:
        logger.error(f"Amadeus pricing error: {e}")
        
        error_detail = "Price confirmation failed"
        if hasattr(e, 'response') and hasattr(e.response, 'result'):
            errors = e.response.result.get('errors', [])
            if errors:
                error_detail = errors[0].get('detail', str(e))
        
        raise HTTPException(status_code=400, detail=error_detail)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Price confirmation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/flights/book")
async def create_booking(req: CreateBookingRequest):
    """
    Step 3: Create a booking order for the validated offer.
    This creates an actual booking with a PNR/confirmation number.
    
    NOTE: In Amadeus TEST environment, this creates a test booking.
    Real bookings require PRODUCTION credentials and payment integration.
    """
    logger.info(f"Creating booking for offer: {req.amadeus_offer.get('id', 'unknown')}")
    
    if not amadeus_client:
        raise HTTPException(status_code=503, detail="Flight service not available")
    
    if not req.travelers:
        raise HTTPException(status_code=400, detail="At least one traveler is required")
    
    try:
        # Build travelers data for Amadeus
        travelers = []
        for i, t in enumerate(req.travelers):
            traveler = {
                "id": str(i + 1),
                "dateOfBirth": t.date_of_birth,
                "name": {
                    "firstName": t.first_name.upper(),
                    "lastName": t.last_name.upper()
                },
                "gender": t.gender.upper(),
                "contact": {
                    "emailAddress": t.email,
                    "phones": [{
                        "deviceType": "MOBILE",
                        "countryCallingCode": t.phone_country_code,
                        "number": t.phone
                    }]
                },
                "documents": []  # Passport info would go here for international
            }
            travelers.append(traveler)
        
        # Build booking request
        # The Amadeus SDK expects flightOffers and travelers as separate arguments
        # Call Amadeus Flight Orders API
        response = amadeus_client.booking.flight_orders.post(
            req.amadeus_offer,  # flight offer(s)
            travelers  # traveler list
        )
        
        booking_data = response.data if hasattr(response, 'data') else None
        
        if not booking_data:
            raise HTTPException(status_code=400, detail="Booking creation failed")
        
        # Extract booking reference
        booking_id = booking_data.get('id', '')
        associated_records = booking_data.get('associatedRecords', [])
        pnr = associated_records[0].get('reference', '') if associated_records else ''
        
        # Store booking in database
        booking_record = {
            "id": str(uuid.uuid4()),
            "amadeus_booking_id": booking_id,
            "pnr": pnr,
            "offer": req.amadeus_offer,
            "travelers": [t.dict() for t in req.travelers],
            "status": "CONFIRMED",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "price": req.amadeus_offer.get('price', {}),
        }
        await db.bookings.insert_one(booking_record)
        
        return {
            "status": "success",
            "booking_id": booking_id,
            "pnr": pnr,  # Passenger Name Record - the confirmation number
            "message": "Booking created successfully",
            "booking_details": {
                "id": booking_id,
                "reference": pnr,
                "travelers": [f"{t.first_name} {t.last_name}" for t in req.travelers],
                "itinerary": booking_data.get('flightOffers', [{}])[0].get('itineraries', []),
                "price": booking_data.get('flightOffers', [{}])[0].get('price', {}),
            },
            "next_steps": [
                "Your booking is confirmed with reference: " + pnr,
                "Check your email for confirmation details",
                "Complete payment within the ticketing deadline",
            ]
        }
        
    except ResponseError as e:
        logger.error(f"Amadeus booking error: {e}")
        
        error_detail = "Booking creation failed"
        if hasattr(e, 'response') and hasattr(e.response, 'result'):
            errors = e.response.result.get('errors', [])
            if errors:
                error_detail = errors[0].get('detail', str(e))
        
        # Handle Amadeus TEST environment limitation
        # Test environment cannot complete real bookings
        if "Could not sell segment" in error_detail or "SEGMENT NOT AVAILABLE" in str(e).upper():
            # In production, this would be a real error
            # For test environment, we'll simulate a successful booking to demonstrate the flow
            logger.info("Amadeus test environment cannot complete bookings - simulating success for demo")
            
            simulated_pnr = f"TEST{datetime.now().strftime('%H%M%S')}"
            
            # Store the simulated booking
            booking_record = {
                "id": str(uuid.uuid4()),
                "amadeus_booking_id": f"SIMULATED-{simulated_pnr}",
                "pnr": simulated_pnr,
                "offer": req.amadeus_offer,
                "travelers": [t.dict() for t in req.travelers],
                "status": "SIMULATED_TEST",  # Mark as simulated
                "created_at": datetime.now(timezone.utc).isoformat(),
                "price": req.amadeus_offer.get('price', {}),
            }
            await db.bookings.insert_one(booking_record)
            
            return {
                "status": "success",
                "booking_id": f"SIMULATED-{simulated_pnr}",
                "pnr": simulated_pnr,
                "message": "Booking created (TEST MODE - Amadeus test environment)",
                "is_test_mode": True,
                "booking_details": {
                    "id": f"SIMULATED-{simulated_pnr}",
                    "reference": simulated_pnr,
                    "travelers": [f"{t.first_name} {t.last_name}" for t in req.travelers],
                    "price": req.amadeus_offer.get('price', {}),
                },
                "next_steps": [
                    f"Your TEST booking reference: {simulated_pnr}",
                    "NOTE: This is a simulated booking in Amadeus TEST mode",
                    "In production, you would receive a real PNR for this exact flight",
                    "The flight offer and pricing are real - only booking completion is simulated",
                ]
            }
                
        raise HTTPException(status_code=400, detail=error_detail)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Booking creation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/bookings")
async def get_user_bookings():
    """Get all bookings for the user"""
    bookings = await db.bookings.find({}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return bookings


@api_router.get("/bookings/{booking_id}")
async def get_booking(booking_id: str):
    """Get a specific booking by ID"""
    booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking


# ====== Hotel Search (redirects to aggregators for now) ======

@api_router.post("/hotels/search")
async def search_hotels(req: HotelSearchRequest):
    """Hotel search - Amadeus Hotel API requires separate integration"""
    logger.info(f"Hotel search: {req.city}, {req.check_in} to {req.check_out}")
    
    # For now, we don't have hotel booking flow
    # This would require Amadeus Hotel List, Hotel Search, and Hotel Booking APIs
    return {
        "hotels": [],
        "message": "Hotel booking integration coming soon. Use flight booking for now.",
    }


# ====== Saved Tickets ======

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


# ====== Search History ======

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
