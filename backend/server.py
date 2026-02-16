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

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Load global airport database
with open(ROOT_DIR / 'airports.json', 'r') as f:
    AIRPORTS = json.load(f)

# Build lookup maps
AIRPORT_BY_CODE = {a['code']: a for a in AIRPORTS}
AIRPORTS_BY_COUNTRY = {}
for a in AIRPORTS:
    country = a['country']
    if country not in AIRPORTS_BY_COUNTRY:
        AIRPORTS_BY_COUNTRY[country] = []
    AIRPORTS_BY_COUNTRY[country].append(a)

# Regional booking site knowledge
REGIONAL_SITES = {
    "Norway": ["norwegian.com", "sas.no", "wideroe.no", "flyr.com"],
    "Sweden": ["sas.se", "norwegian.com", "braathens.se"],
    "Denmark": ["sas.dk", "norwegian.com"],
    "Finland": ["finnair.com", "norwegian.com"],
    "Iceland": ["icelandair.com", "play.co.is"],
    "United Kingdom": ["easyjet.com", "ryanair.com", "jet2.com", "ba.com", "tui.co.uk"],
    "Ireland": ["aerlingus.com", "ryanair.com"],
    "Germany": ["eurowings.com", "lufthansa.com", "condor.com", "tuifly.com"],
    "France": ["airfrance.com", "transavia.com", "volotea.com"],
    "Spain": ["vueling.com", "iberia.com", "ryanair.com", "volotea.com"],
    "Italy": ["itaairways.com", "ryanair.com", "volotea.com", "easyjet.com"],
    "Netherlands": ["klm.com", "transavia.com"],
    "Turkey": ["turkishairlines.com", "pegasus.com.tr", "sunexpress.com"],
    "UAE": ["emirates.com", "etihad.com", "flydubai.com", "airarabia.com"],
    "Qatar": ["qatarairways.com"],
    "India": ["airindia.com", "goindigo.in", "spicejet.com", "akasaair.com"],
    "Japan": ["ana.co.jp", "jal.co.jp", "skymark.co.jp", "peach-aviation.com"],
    "South Korea": ["koreanair.com", "flyasiana.com", "jejuair.net", "twayair.com"],
    "Thailand": ["thaiairways.com", "airasia.com", "nokair.com"],
    "Singapore": ["singaporeair.com", "scoot.com"],
    "Malaysia": ["malaysiaairlines.com", "airasia.com"],
    "Indonesia": ["garuda-indonesia.com", "lionair.co.id", "airasia.com"],
    "Australia": ["qantas.com", "virginaustralia.com", "jetstar.com", "rex.com.au"],
    "New Zealand": ["airnewzealand.com", "jetstar.com"],
    "Brazil": ["latam.com", "voegol.com.br", "voeazul.com.br"],
    "Mexico": ["volaris.com", "vivaaerobus.com", "aeromexico.com"],
    "Canada": ["aircanada.com", "westjet.com", "flairairlines.com", "porterairlines.com"],
    "United States": ["southwest.com", "spirit.com", "frontier.com", "jetblue.com", "delta.com", "united.com", "aa.com", "alaskaair.com"],
    "South Africa": ["flysafair.co.za", "flymango.com", "kulula.com"],
    "Kenya": ["kenya-airways.com", "jambojet.com"],
    "Egypt": ["egyptair.com", "airmena.aero"],
    "Morocco": ["royalairmaroc.com", "airarabia.com"],
    "Saudi Arabia": ["saudia.com", "flyadeal.com", "flynas.com"],
    "China": ["airchina.com", "csair.com", "ceair.com", "juneyaoair.com"],
    "Philippines": ["philippineairlines.com", "cebupacificair.com"],
    "Vietnam": ["vietnamairlines.com", "vietjetair.com", "bambooairways.com"],
}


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


@api_router.get("/")
async def root():
    return {"message": "AI Flight & Hotel Finder API"}

@api_router.get("/airports")
async def get_all_airports():
    return AIRPORTS

@api_router.get("/airports/search")
async def search_airports(q: str = Query("", min_length=1)):
    query = q.lower().strip()
    results = []
    # Exact code match first
    for a in AIRPORTS:
        if a["code"].lower() == query or (a.get("icao","").lower() == query):
            results.append(a)
    # Then partial matches
    for a in AIRPORTS:
        if a in results:
            continue
        if (query in a["code"].lower()
            or query in a["name"].lower()
            or query in a["city"].lower()
            or query in a["country"].lower()
            or query in a.get("icao","").lower()):
            results.append(a)
    return results[:20]


def _get_regional_context(from_code: str, to_code: str) -> str:
    """Build regional booking site context for the AI."""
    from_airport = AIRPORT_BY_CODE.get(from_code, {})
    to_airport = AIRPORT_BY_CODE.get(to_code, {})
    from_country = from_airport.get("country", "")
    to_country = to_airport.get("country", "")

    sites = set()
    for country in [from_country, to_country]:
        if country in REGIONAL_SITES:
            sites.update(REGIONAL_SITES[country])

    if not sites:
        sites = {"google.com/travel/flights", "skyscanner.com", "kayak.com", "expedia.com"}

    context = f"Departure country: {from_country}. Arrival country: {to_country}.\n"
    context += f"MUST check these regional/local booking sites: {', '.join(sorted(sites))}\n"
    context += "Also check international aggregators: Google Flights, Skyscanner, Momondo, Kiwi.com\n"
    return context


@api_router.post("/flights/search")
async def search_flights(req: FlightSearchRequest):
    logger.info(f"Flight search: {req.from_airport} -> {req.to_airport} on {req.departure_date}, trip_type={req.trip_type}")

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

    from_info = AIRPORT_BY_CODE.get(req.from_airport, {"city": req.from_airport, "country": "Unknown"})
    to_info = AIRPORT_BY_CODE.get(req.to_airport, {"city": req.to_airport, "country": "Unknown"})
    regional_ctx = _get_regional_context(req.from_airport, req.to_airport)
    is_round_trip = req.trip_type == "round_trip" and req.return_date

    leg_instruction = ""
    if is_round_trip:
        leg_instruction = f'ROUND TRIP. Include "leg":"outbound" ({req.from_airport}->{req.to_airport}, {req.departure_date}) and "leg":"return" ({req.to_airport}->{req.from_airport}, {req.return_date}). 6 outbound + 6 return flights.'
    else:
        leg_instruction = f'ONE-WAY. 8 flights. All "leg":"outbound".'

    system_msg = f"""You are a deep flight search engine that scans ALL booking platforms worldwide.
{regional_ctx}
{leg_instruction}

Return ONLY a JSON array. Each flight:
{{"airline":"Name","airline_code":"XX","flight_number":"XX1234","departure_time":"HH:MM","arrival_time":"HH:MM","duration":"Xh Ym","stops":0,"stop_cities":[],"price":199,"currency":"USD","cabin_class":"economy","aircraft":"Boeing 737","booking_url":"DEEP_LINK","departure_airport":"{req.from_airport}","arrival_airport":"{req.to_airport}","baggage":"1 carry-on","refundable":false,"source":"site_name","leg":"outbound"}}

CRITICAL: booking_url must be a DEEP LINK to the airline's own booking page with the SPECIFIC FLIGHT pre-selected:
- The URL must include: origin airport, destination airport, exact date, number of passengers, and if possible the flight number
- Use the airline's OFFICIAL website booking URL format:
  * Delta: https://www.delta.com/flight-search/book-a-flight?origin={req.from_airport}&destination={req.to_airport}&departureDate=MM/DD/YYYY&paxCount={req.passengers}&cabinClass=MAIN
  * United: https://www.united.com/en/us/fsr/choose-flights?f={req.from_airport}&t={req.to_airport}&d=YYYY-MM-DD&tt=1&px={req.passengers}&taxng=1&sc=7
  * American: https://www.aa.com/booking/find-flights?origin={req.from_airport}&destination={req.to_airport}&departDate=YYYY-MM-DD&pax={req.passengers}&type=OneWay
  * Southwest: https://www.southwest.com/air/booking/select.html?originationAirportCode={req.from_airport}&destinationAirportCode={req.to_airport}&departureDate=YYYY-MM-DD&adultPassengersCount={req.passengers}
  * JetBlue: https://www.jetblue.com/booking/flights?from={req.from_airport}&to={req.to_airport}&depart=YYYY-MM-DD&adults={req.passengers}
  * Spirit: https://www.spirit.com/book/flights?journeyFrom={req.from_airport}&journeyTo={req.to_airport}&departDate=YYYY-MM-DD&ADT={req.passengers}
  * Frontier: https://booking.flyfrontier.com/Flight/Select?o1={req.from_airport}&d1={req.to_airport}&dd1=YYYY-MM-DD&ADT={req.passengers}
  * Norwegian: https://www.norwegian.com/en/booking/flight-offers/?AdultCount={req.passengers}&D_City={req.from_airport}&A_City={req.to_airport}&D_Day=DD&D_Month=YYYYMM&TripType=1
  * SAS: https://www.flysas.com/en/book/flights?from={req.from_airport}&to={req.to_airport}&outDate=YYYY-MM-DD&adt={req.passengers}
  * Ryanair: https://www.ryanair.com/gb/en/trip/flights/select?adults={req.passengers}&dateOut=YYYY-MM-DD&origin={req.from_airport}&destination={req.to_airport}
  * easyJet: https://www.easyjet.com/en/booking/select-flight?origin={req.from_airport}&destination={req.to_airport}&outboundDate=YYYY-MM-DD&adults={req.passengers}
  * Wideroe: https://www.wideroe.no/en/booking?from={req.from_airport}&to={req.to_airport}&date=YYYY-MM-DD&pax={req.passengers}
  * For ANY other airline, construct their official booking URL with all parameters.

Replace date placeholders with actual dates. "source" = airline name.
Use REAL airlines for this route. Realistic current market prices. Sort cheapest first per leg."""

    user_msg = f"Deep search: {from_info['city']} ({req.from_airport}) to {to_info['city']} ({req.to_airport}), {req.departure_date}, {req.passengers} pax, {req.cabin_class}."
    if is_round_trip:
        user_msg += f" Return {req.return_date}."

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"flight-{uuid.uuid4()}",
            system_message=system_msg,
        ).with_model("openai", "gpt-4.1")

        response = await chat.send_message(UserMessage(text=user_msg))
        clean = response.strip()
        if clean.startswith("```"):
            clean = clean.split("\n", 1)[1] if "\n" in clean else clean[3:]
            if clean.endswith("```"):
                clean = clean[:-3]
            clean = clean.strip()

        flights = json.loads(clean)
        if isinstance(flights, dict):
            flights = flights.get("flights", flights.get("results", []))

        return {"flights": flights, "search_id": search_record.id}
    except json.JSONDecodeError:
        logger.error(f"JSON parse error, raw: {response[:300] if 'response' in dir() else 'N/A'}")
        return {"flights": [], "error": "Failed to parse flight results"}
    except Exception as e:
        logger.error(f"Flight search error: {e}")
        return {"flights": [], "error": str(e)}


@api_router.post("/hotels/search")
async def search_hotels(req: HotelSearchRequest):
    logger.info(f"Hotel search: {req.city}, {req.check_in} to {req.check_out}")

    system_msg = f"""You are a deep hotel search engine scanning ALL booking platforms worldwide.
Search across: Booking.com, Hotels.com, Expedia, Agoda, Hostelworld, Trivago, Airbnb-style, local hotel sites.

Return ONLY a JSON array. 8 hotels sorted cheapest first.
Each hotel:
{{"name":"Hotel Name","rating":4.2,"stars":3,"price_per_night":89,"total_price":178,"currency":"USD","address":"123 Main St","amenities":["Free WiFi","Pool"],"booking_url":"DEEP_LINK","distance_to_center":"1.2 km","free_cancellation":true,"breakfast_included":false,"source":"platform_name"}}

CRITICAL: booking_url must be a DEEP LINK to the SPECIFIC HOTEL's booking page with dates pre-filled:
- Booking.com: https://www.booking.com/hotel/COUNTRY_CODE/hotel-slug.html?checkin={req.check_in}&checkout={req.check_out}&group_adults={req.guests}&no_rooms=1
- Hotels.com: https://www.hotels.com/ho123456/?q-check-in={req.check_in}&q-check-out={req.check_out}&q-room-0-adults={req.guests}
- Expedia: https://www.expedia.com/CITY-Hotels-HOTEL_NAME.h123456.Hotel-Information?chkin={req.check_in}&chkout={req.check_out}&rm1=a{req.guests}
- Agoda: https://www.agoda.com/hotel-name/hotel/city-COUNTRY.html?checkIn={req.check_in}&checkOut={req.check_out}&rooms=1&adults={req.guests}

Use REAL hotel names. Mix different booking platforms for "source". Realistic prices. Sort cheapest first."""

    user_msg = f"Deep search: cheapest hotels in {req.city}, {req.check_in} to {req.check_out}, {req.guests} guests."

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
        if isinstance(hotels, dict):
            hotels = hotels.get("hotels", hotels.get("results", []))

        return {"hotels": hotels}
    except json.JSONDecodeError:
        logger.error(f"JSON parse error, raw: {response[:300] if 'response' in dir() else 'N/A'}")
        return {"hotels": [], "error": "Failed to parse hotel results"}
    except Exception as e:
        logger.error(f"Hotel search error: {e}")
        return {"hotels": [], "error": str(e)}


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
