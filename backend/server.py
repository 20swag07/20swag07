from fastapi import FastAPI, APIRouter, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# LLM Key
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ---- Airport Data ----
AIRPORTS = [
    {"code": "JFK", "name": "John F. Kennedy International", "city": "New York", "country": "United States"},
    {"code": "LAX", "name": "Los Angeles International", "city": "Los Angeles", "country": "United States"},
    {"code": "ORD", "name": "O'Hare International", "city": "Chicago", "country": "United States"},
    {"code": "ATL", "name": "Hartsfield-Jackson Atlanta International", "city": "Atlanta", "country": "United States"},
    {"code": "DFW", "name": "Dallas/Fort Worth International", "city": "Dallas", "country": "United States"},
    {"code": "DEN", "name": "Denver International", "city": "Denver", "country": "United States"},
    {"code": "SFO", "name": "San Francisco International", "city": "San Francisco", "country": "United States"},
    {"code": "SEA", "name": "Seattle-Tacoma International", "city": "Seattle", "country": "United States"},
    {"code": "MIA", "name": "Miami International", "city": "Miami", "country": "United States"},
    {"code": "BOS", "name": "Logan International", "city": "Boston", "country": "United States"},
    {"code": "LHR", "name": "Heathrow", "city": "London", "country": "United Kingdom"},
    {"code": "LGW", "name": "Gatwick", "city": "London", "country": "United Kingdom"},
    {"code": "CDG", "name": "Charles de Gaulle", "city": "Paris", "country": "France"},
    {"code": "ORY", "name": "Orly", "city": "Paris", "country": "France"},
    {"code": "FRA", "name": "Frankfurt", "city": "Frankfurt", "country": "Germany"},
    {"code": "MUC", "name": "Munich", "city": "Munich", "country": "Germany"},
    {"code": "AMS", "name": "Schiphol", "city": "Amsterdam", "country": "Netherlands"},
    {"code": "MAD", "name": "Adolfo Suarez Madrid-Barajas", "city": "Madrid", "country": "Spain"},
    {"code": "BCN", "name": "Barcelona-El Prat", "city": "Barcelona", "country": "Spain"},
    {"code": "FCO", "name": "Leonardo da Vinci-Fiumicino", "city": "Rome", "country": "Italy"},
    {"code": "MXP", "name": "Milan Malpensa", "city": "Milan", "country": "Italy"},
    {"code": "IST", "name": "Istanbul", "city": "Istanbul", "country": "Turkey"},
    {"code": "DXB", "name": "Dubai International", "city": "Dubai", "country": "UAE"},
    {"code": "AUH", "name": "Abu Dhabi International", "city": "Abu Dhabi", "country": "UAE"},
    {"code": "DOH", "name": "Hamad International", "city": "Doha", "country": "Qatar"},
    {"code": "SIN", "name": "Changi", "city": "Singapore", "country": "Singapore"},
    {"code": "HKG", "name": "Hong Kong International", "city": "Hong Kong", "country": "China"},
    {"code": "NRT", "name": "Narita International", "city": "Tokyo", "country": "Japan"},
    {"code": "HND", "name": "Haneda", "city": "Tokyo", "country": "Japan"},
    {"code": "ICN", "name": "Incheon International", "city": "Seoul", "country": "South Korea"},
    {"code": "BKK", "name": "Suvarnabhumi", "city": "Bangkok", "country": "Thailand"},
    {"code": "SYD", "name": "Sydney Kingsford Smith", "city": "Sydney", "country": "Australia"},
    {"code": "MEL", "name": "Melbourne Tullamarine", "city": "Melbourne", "country": "Australia"},
    {"code": "DEL", "name": "Indira Gandhi International", "city": "New Delhi", "country": "India"},
    {"code": "BOM", "name": "Chhatrapati Shivaji Maharaj International", "city": "Mumbai", "country": "India"},
    {"code": "GRU", "name": "Sao Paulo-Guarulhos", "city": "Sao Paulo", "country": "Brazil"},
    {"code": "MEX", "name": "Benito Juarez International", "city": "Mexico City", "country": "Mexico"},
    {"code": "CUN", "name": "Cancun International", "city": "Cancun", "country": "Mexico"},
    {"code": "YYZ", "name": "Toronto Pearson International", "city": "Toronto", "country": "Canada"},
    {"code": "YVR", "name": "Vancouver International", "city": "Vancouver", "country": "Canada"},
    {"code": "CPT", "name": "Cape Town International", "city": "Cape Town", "country": "South Africa"},
    {"code": "JNB", "name": "O.R. Tambo International", "city": "Johannesburg", "country": "South Africa"},
    {"code": "CAI", "name": "Cairo International", "city": "Cairo", "country": "Egypt"},
    {"code": "NBO", "name": "Jomo Kenyatta International", "city": "Nairobi", "country": "Kenya"},
    {"code": "PEK", "name": "Beijing Capital International", "city": "Beijing", "country": "China"},
    {"code": "PVG", "name": "Shanghai Pudong International", "city": "Shanghai", "country": "China"},
    {"code": "KUL", "name": "Kuala Lumpur International", "city": "Kuala Lumpur", "country": "Malaysia"},
    {"code": "CGK", "name": "Soekarno-Hatta International", "city": "Jakarta", "country": "Indonesia"},
    {"code": "MNL", "name": "Ninoy Aquino International", "city": "Manila", "country": "Philippines"},
    {"code": "LIS", "name": "Humberto Delgado", "city": "Lisbon", "country": "Portugal"},
    {"code": "ZRH", "name": "Zurich", "city": "Zurich", "country": "Switzerland"},
    {"code": "VIE", "name": "Vienna International", "city": "Vienna", "country": "Austria"},
    {"code": "CPH", "name": "Copenhagen", "city": "Copenhagen", "country": "Denmark"},
    {"code": "OSL", "name": "Oslo Gardermoen", "city": "Oslo", "country": "Norway"},
    {"code": "ARN", "name": "Stockholm Arlanda", "city": "Stockholm", "country": "Sweden"},
    {"code": "HEL", "name": "Helsinki-Vantaa", "city": "Helsinki", "country": "Finland"},
    {"code": "ATH", "name": "Athens International", "city": "Athens", "country": "Greece"},
    {"code": "DUB", "name": "Dublin", "city": "Dublin", "country": "Ireland"},
    {"code": "EDI", "name": "Edinburgh", "city": "Edinburgh", "country": "United Kingdom"},
    {"code": "WAW", "name": "Warsaw Chopin", "city": "Warsaw", "country": "Poland"},
    {"code": "PRG", "name": "Vaclav Havel Prague", "city": "Prague", "country": "Czech Republic"},
    {"code": "BUD", "name": "Budapest Ferenc Liszt", "city": "Budapest", "country": "Hungary"},
    {"code": "OTP", "name": "Henri Coanda International", "city": "Bucharest", "country": "Romania"},
    {"code": "LAS", "name": "Harry Reid International", "city": "Las Vegas", "country": "United States"},
    {"code": "MCO", "name": "Orlando International", "city": "Orlando", "country": "United States"},
    {"code": "PHX", "name": "Phoenix Sky Harbor International", "city": "Phoenix", "country": "United States"},
    {"code": "IAH", "name": "George Bush Intercontinental", "city": "Houston", "country": "United States"},
    {"code": "MSP", "name": "Minneapolis-Saint Paul International", "city": "Minneapolis", "country": "United States"},
    {"code": "DTW", "name": "Detroit Metropolitan", "city": "Detroit", "country": "United States"},
    {"code": "PHL", "name": "Philadelphia International", "city": "Philadelphia", "country": "United States"},
    {"code": "EWR", "name": "Newark Liberty International", "city": "Newark", "country": "United States"},
    {"code": "IAD", "name": "Washington Dulles International", "city": "Washington DC", "country": "United States"},
    {"code": "DCA", "name": "Ronald Reagan Washington National", "city": "Washington DC", "country": "United States"},
    {"code": "CLT", "name": "Charlotte Douglas International", "city": "Charlotte", "country": "United States"},
    {"code": "SAN", "name": "San Diego International", "city": "San Diego", "country": "United States"},
    {"code": "TPA", "name": "Tampa International", "city": "Tampa", "country": "United States"},
    {"code": "HNL", "name": "Daniel K. Inouye International", "city": "Honolulu", "country": "United States"},
    {"code": "ANC", "name": "Ted Stevens Anchorage International", "city": "Anchorage", "country": "United States"},
]

# ---- Models ----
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

class SearchRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_airport: str
    to_airport: str
    departure_date: str
    return_date: Optional[str] = None
    passengers: int
    trip_type: str = "one_way"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# ---- Routes ----
@api_router.get("/")
async def root():
    return {"message": "AI Flight & Hotel Finder API"}

@api_router.get("/airports")
async def get_all_airports():
    return AIRPORTS

@api_router.get("/airports/search")
async def search_airports(q: str = Query("", min_length=1)):
    query = q.lower()
    results = [
        a for a in AIRPORTS
        if query in a["code"].lower()
        or query in a["name"].lower()
        or query in a["city"].lower()
        or query in a["country"].lower()
    ]
    return results[:15]

@api_router.post("/flights/search")
async def search_flights(req: FlightSearchRequest):
    logger.info(f"Flight search: {req.from_airport} -> {req.to_airport} on {req.departure_date}, trip_type={req.trip_type}")

    search_record = SearchRecord(
        from_airport=req.from_airport,
        to_airport=req.to_airport,
        departure_date=req.departure_date,
        return_date=req.return_date,
        passengers=req.passengers,
        trip_type=req.trip_type,
    )
    await db.search_history.insert_one({
        "id": search_record.id,
        "from_airport": search_record.from_airport,
        "to_airport": search_record.to_airport,
        "departure_date": search_record.departure_date,
        "return_date": search_record.return_date,
        "passengers": search_record.passengers,
        "trip_type": search_record.trip_type,
        "created_at": search_record.created_at,
    })

    from_name = _get_airport_display(req.from_airport)
    to_name = _get_airport_display(req.to_airport)
    is_round_trip = req.trip_type == "round_trip" and req.return_date

    round_trip_instruction = ""
    if is_round_trip:
        round_trip_instruction = f"""
This is a ROUND TRIP. Include BOTH outbound and return flights.
For each flight option, include "leg" field: "outbound" or "return".
Generate 6 outbound flights ({req.from_airport}->{req.to_airport} on {req.departure_date}) and 6 return flights ({req.to_airport}->{req.from_airport} on {req.return_date}).
"""
    else:
        round_trip_instruction = "This is a ONE-WAY flight. Generate 8 one-way flight options."

    system_msg = f"""You are an expert flight price comparison engine. Return ONLY a JSON array, no markdown.
{round_trip_instruction}
Each flight object:
{{"airline":"Name","airline_code":"XX","flight_number":"XX1234","departure_time":"HH:MM","arrival_time":"HH:MM","duration":"Xh Ym","stops":0,"stop_cities":[],"price":199,"currency":"USD","cabin_class":"economy","aircraft":"Boeing 737","booking_url":"URL","departure_airport":"CODE","arrival_airport":"CODE","baggage":"1 carry-on","refundable":false,"source":"platform_name","leg":"outbound"}}

CRITICAL booking_url rules - use the AIRLINE'S OWN booking website with flight-specific deep links:
- Delta: https://www.delta.com/flight-search/book-a-flight?cacheKeySuffix=FLIGHTNUMBER
- United: https://www.united.com/en/us/fsr/choose-flights?f=ORIGIN&t=DEST&d=DATE&tt=1&sc=7&px=1&taxng=1&newHP=True&clm=7&st=bestmatches&tqp=A
- American: https://www.aa.com/booking/find-flights?origin=ORIGIN&destination=DEST&departDate=DATE&pax=1&type=OneWay&searchType=Award
- Southwest: https://www.southwest.com/air/booking/select.html?originationAirportCode=ORIGIN&destinationAirportCode=DEST&departureDate=DATE
- JetBlue: https://www.jetblue.com/booking/flights?from=ORIGIN&to=DEST&depart=DATE&isMultiCity=false&noOfRoute=1&lang=en&adults=1&children=0&infants=0
- Spirit: https://www.spirit.com/book/flights?journeyFrom=ORIGIN&journeyTo=DEST&departDate=DATE
- Frontier: https://www.flyfrontier.com/booking/flights?from=ORIGIN&to=DEST&date=DATE
- Ryanair: https://www.ryanair.com/gb/en/trip/flights/select?adults=1&dateOut=DATE&origin=ORIGIN&destination=DEST
- easyJet: https://www.easyjet.com/en/booking/select-flight?origin=ORIGIN&destination=DEST&outboundDate=DATE
- For other airlines, use their official booking page URL.
Replace ORIGIN, DEST, DATE, FLIGHTNUMBER with actual values. DATE format varies by airline.

"source" should be the airline name (e.g. "Delta Air Lines", "United Airlines").
Use REAL airlines for this route. Realistic prices. Sort cheapest first within each leg."""

    user_msg = f"Flights from {from_name} ({req.from_airport}) to {to_name} ({req.to_airport}), depart {req.departure_date}, {req.passengers} pax, {req.cabin_class}."
    if is_round_trip:
        user_msg += f" Return {req.return_date}."

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"flight-{uuid.uuid4()}",
            system_message=system_msg,
        ).with_model("openai", "gpt-4.1")

        response = await chat.send_message(UserMessage(text=user_msg))

        # Strip markdown fences if present
        clean = response.strip()
        if clean.startswith("```"):
            clean = clean.split("\n", 1)[1] if "\n" in clean else clean[3:]
            if clean.endswith("```"):
                clean = clean[:-3]
            clean = clean.strip()

        flights = json.loads(clean)
        if isinstance(flights, dict) and "flights" in flights:
            flights = flights["flights"]

        return {"flights": flights, "search_id": search_record.id}
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}, raw: {response[:500] if 'response' in dir() else 'N/A'}")
        return {"flights": [], "error": "Failed to parse flight results"}
    except Exception as e:
        logger.error(f"Flight search error: {e}")
        return {"flights": [], "error": str(e)}


@api_router.post("/hotels/search")
async def search_hotels(req: HotelSearchRequest):
    logger.info(f"Hotel search: {req.city}, {req.check_in} to {req.check_out}")

    system_msg = """You are a hotel price comparison engine. Return ONLY a JSON array, no markdown.
Return 8 hotels sorted cheapest first.
Each hotel:
{"name":"Hotel Name","rating":4.2,"stars":3,"price_per_night":89,"total_price":178,"currency":"USD","address":"123 Main St","amenities":["Free WiFi","Pool"],"booking_url":"URL","distance_to_center":"1.2 km","free_cancellation":true,"breakfast_included":false,"source":"platform_name"}

CRITICAL booking_url rules - use DIVERSE booking platforms with direct search links:
- Hotels.com: https://www.hotels.com/search.do?q-destination=CITY&q-check-in=CHECKIN&q-check-out=CHECKOUT&q-rooms=1&q-room-0-adults=GUESTS&sort-order=PRICE_LOW_TO_HIGH
- Expedia: https://www.expedia.com/Hotel-Search?destination=CITY&startDate=CHECKIN&endDate=CHECKOUT&rooms=1&adults=GUESTS&sort=PRICE_LOW_TO_HIGH
- Agoda: https://www.agoda.com/search?city=CITY&checkIn=CHECKIN&checkOut=CHECKOUT&rooms=1&adults=GUESTS&sort=priceLowToHigh
- Booking.com: https://www.booking.com/searchresults.html?ss=CITY&checkin=CHECKIN&checkout=CHECKOUT&group_adults=GUESTS&order=price
- Hostelworld: https://www.hostelworld.com/search?search_keywords=CITY&DateRange=CHECKIN,CHECKOUT&NumberOfGuests=GUESTS
- Trivago: https://www.trivago.com/en-US/srl/hotels-CITY?search=CITY&aDateRange%5Barr%5D=CHECKIN&aDateRange%5Bdep%5D=CHECKOUT

Mix different platforms for "source". Use REAL hotel names. Replace CITY, CHECKIN, CHECKOUT, GUESTS with actual values."""

    user_msg = f"Cheapest hotels in {req.city}, check-in {req.check_in}, check-out {req.check_out}, {req.guests} guests."

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"hotel-{uuid.uuid4()}",
            system_message=system_msg,
        ).with_model("openai", "gpt-4.1")

        response = await chat.send_message(UserMessage(text=user_msg))

        clean = response.strip()
        if clean.startswith("```"):
            clean = clean.split("\n", 1)[1] if "\n" in clean else clean[3:]
            if clean.endswith("```"):
                clean = clean[:-3]
            clean = clean.strip()

        hotels = json.loads(clean)
        if isinstance(hotels, dict) and "hotels" in hotels:
            hotels = hotels["hotels"]

        return {"hotels": hotels}
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}, raw: {response[:500] if 'response' in dir() else 'N/A'}")
        return {"hotels": [], "error": "Failed to parse hotel results"}
    except Exception as e:
        logger.error(f"Hotel search error: {e}")
        return {"hotels": [], "error": str(e)}


@api_router.get("/searches")
async def get_search_history():
    searches = await db.search_history.find(
        {}, {"_id": 0}
    ).sort("created_at", -1).to_list(20)
    return searches


@api_router.delete("/searches")
async def clear_search_history():
    await db.search_history.delete_many({})
    return {"message": "History cleared"}


def _get_airport_display(code: str) -> str:
    for a in AIRPORTS:
        if a["code"] == code:
            return a['city']
    return code


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
