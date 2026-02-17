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
from urllib.parse import quote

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

with open(ROOT_DIR / 'airports.json', 'r') as f:
    AIRPORTS = json.load(f)

AIRPORT_BY_CODE = {a['code']: a for a in AIRPORTS}

REGIONAL_SITES = {
    "Norway": ["norwegian.com", "sas.no", "wideroe.no", "flyr.com"],
    "Sweden": ["sas.se", "norwegian.com"],
    "Denmark": ["sas.dk", "norwegian.com"],
    "Finland": ["finnair.com", "norwegian.com"],
    "Iceland": ["icelandair.com", "play.co.is"],
    "United Kingdom": ["easyjet.com", "ryanair.com", "ba.com"],
    "Ireland": ["aerlingus.com", "ryanair.com"],
    "Germany": ["eurowings.com", "lufthansa.com"],
    "France": ["airfrance.com", "transavia.com"],
    "Spain": ["vueling.com", "iberia.com", "ryanair.com"],
    "Italy": ["itaairways.com", "ryanair.com"],
    "Netherlands": ["klm.com", "transavia.com"],
    "Turkey": ["turkishairlines.com", "pegasus.com.tr"],
    "UAE": ["emirates.com", "flydubai.com"],
    "Qatar": ["qatarairways.com"],
    "India": ["airindia.com", "goindigo.in", "spicejet.com"],
    "Japan": ["ana.co.jp", "jal.co.jp"],
    "South Korea": ["koreanair.com", "flyasiana.com"],
    "Thailand": ["thaiairways.com", "airasia.com"],
    "Singapore": ["singaporeair.com", "scoot.com"],
    "Malaysia": ["malaysiaairlines.com", "airasia.com"],
    "Indonesia": ["garuda-indonesia.com", "lionair.co.id"],
    "Australia": ["qantas.com", "virginaustralia.com", "jetstar.com"],
    "New Zealand": ["airnewzealand.com"],
    "Brazil": ["latam.com", "voegol.com.br"],
    "Mexico": ["volaris.com", "aeromexico.com"],
    "Canada": ["aircanada.com", "westjet.com"],
    "United States": ["southwest.com", "spirit.com", "frontier.com", "jetblue.com", "delta.com", "united.com", "aa.com"],
    "South Africa": ["flysafair.co.za"],
    "Saudi Arabia": ["saudia.com", "flynas.com"],
    "China": ["airchina.com", "csair.com"],
}


def _build_booking_links(from_code: str, to_code: str, date: str, passengers: int, return_date: str = None) -> dict:
    """Build region-aware booking URLs from airline & travel sites worldwide. NO Skyscanner."""
    from_info = AIRPORT_BY_CODE.get(from_code, {})
    to_info = AIRPORT_BY_CODE.get(to_code, {})
    from_region = from_info.get('region', '')
    to_region = to_info.get('region', '')
    from_country = from_info.get('country', '')
    to_country = to_info.get('country', '')
    ret = ('/' + return_date) if return_date else ''
    ft = 'roundtrip' if return_date else 'oneway'
    fc = from_info.get('city', from_code).replace(' ', '-').lower()
    tc = to_info.get('city', to_code).replace(' ', '-').lower()

    # Global sites (always included)
    links = {
        "google_flights": f"https://www.google.com/travel/flights?q=flights+from+{from_code}+to+{to_code}+on+{date}+{passengers}+passenger+economy&curr=USD",
        "kayak": f"https://www.kayak.com/flights/{from_code}-{to_code}/{date}{ret}?sort=price_a&adults={passengers}",
        "momondo": f"https://www.momondo.com/flight-search/{from_code}-{to_code}/{date}{ret}?sort=price_a&adults={passengers}",
    }

    # Asian ticket sites
    if from_region == 'Asia' or to_region == 'Asia':
        links["trip_com"] = f"https://www.trip.com/flights/{fc}-to-{tc}/tickets-{from_code.lower()}-{to_code.lower()}?dcity={from_code}&acity={to_code}&ddate={date}&rdate={return_date or ''}&flighttype={ft}&class=y&quantity={passengers}"
        links["traveloka"] = f"https://www.traveloka.com/en-sg/flight/fullsearch?ap={from_code}.{to_code}&dt={date.replace('-','.')}&ps={passengers}.0.0&sc=ECONOMY"
        links["wego"] = f"https://www.wego.com/flights/{from_code}/{to_code}/{date}?adults={passengers}&cabin_class=economy&sort=price"
    if from_country in ['India'] or to_country in ['India']:
        links["cleartrip"] = f"https://www.cleartrip.com/flights/results?adults={passengers}&childs=0&infants=0&class=Economy&depart_date={date}&from={from_code}&to={to_code}&intl={'y' if from_country != to_country else 'n'}"
        links["makemytrip"] = f"https://www.makemytrip.com/flight/search?itinerary={from_code}-{to_code}-{date}&tripType=O&paxType=A-{passengers}_C-0_I-0&cabinClass=E&sTime=202601010000&eTime=202612312359"
    if from_country in ['Japan'] or to_country in ['Japan']:
        links["skyticket"] = f"https://skyticket.jp/flights/{from_code}-{to_code}/?departure_date={date}&adults={passengers}"
    if from_country in ['South Korea'] or to_country in ['South Korea']:
        links["naver_flights"] = f"https://flight.naver.com/flights/international/{from_code}-{to_code}-{date.replace('-','')}?adult={passengers}&fareType=Y"
    if from_country in ['Thailand', 'Malaysia', 'Indonesia', 'Philippines', 'Vietnam'] or to_country in ['Thailand', 'Malaysia', 'Indonesia', 'Philippines', 'Vietnam']:
        links["traveloka"] = f"https://www.traveloka.com/en-sg/flight/fullsearch?ap={from_code}.{to_code}&dt={date.replace('-','.')}&ps={passengers}.0.0&sc=ECONOMY"

    # European ticket sites
    if from_region == 'Europe' or to_region == 'Europe':
        links["opodo"] = f"https://www.opodo.com/flights/{from_code}/{to_code}/{date}/{passengers}adults/economy/search"
        links["edreams"] = f"https://www.edreams.com/travel/#/results/type=O;dep={date};from={from_code};to={to_code};pa={passengers};sc=economy"
        links["lastminute"] = f"https://www.lastminute.com/flights/{from_code}-{to_code}/{date}?pax={passengers}"
    if from_country in ['Norway', 'Sweden', 'Denmark', 'Finland']:
        links["norwegian"] = f"https://www.norwegian.com/en/booking/flight-offers/?AdultCount={passengers}&D_City={from_code}&A_City={to_code}&D_Day={date[8:10]}&D_Month={date[0:4]}{date[5:7]}&TripType={'2' if return_date else '1'}"
        links["sas"] = f"https://www.flysas.com/en/book/flights?from={from_code}&to={to_code}&outDate={date}&adt={passengers}"
    if from_country in ['United Kingdom', 'Ireland']:
        links["easyjet"] = f"https://www.easyjet.com/en/booking/select-flight?origin={from_code}&destination={to_code}&outboundDate={date}&adults={passengers}"
        links["jet2"] = f"https://www.jet2.com/flights?from={from_code}&to={to_code}&depart={date}&adults={passengers}"
    if from_country in ['Germany', 'Austria', 'Switzerland']:
        links["eurowings"] = f"https://www.eurowings.com/en/booking/flights/search?origin={from_code}&destination={to_code}&outboundDate={date}&adultCount={passengers}"
    if from_country in ['Spain'] or to_country in ['Spain']:
        links["vueling"] = f"https://www.vueling.com/en/booking/select?origin={from_code}&destination={to_code}&outbound={date}&adults={passengers}"

    # Americas ticket sites
    if from_region == 'North America' or to_region == 'North America' or from_region == 'South America' or to_region == 'South America':
        links["cheapoair"] = f"https://www.cheapoair.com/flights/cheap-flights-from-{from_code}-to-{to_code}/?departDate={date}&pax={passengers}"
        links["priceline"] = f"https://www.priceline.com/m/fly/search/{from_code}-{to_code}-{date.replace('-','')}/{passengers}/?cabin-class=ECO"
    if from_country == 'United States' or to_country == 'United States':
        links["orbitz"] = f"https://www.orbitz.com/Flights-search?trip=oneway&leg1=from:{from_code},to:{to_code},departure:{date}TANYT&passengers=adults:{passengers}&options=sortby:price"
    if from_country in ['Brazil'] or to_country in ['Brazil']:
        links["decolar"] = f"https://www.decolar.com/shop/flights/results/oneway/{from_code}/{to_code}/{date}/{passengers}/0/0/NA/NA/NA/NA"
    if from_country in ['Mexico'] or to_country in ['Mexico']:
        links["volaris"] = f"https://www.volaris.com/en/flight/select?from={from_code}&to={to_code}&departure={date}&passengers={passengers}"

    # Middle East & Africa ticket sites
    if from_region == 'Middle East' or to_region == 'Middle East':
        links["wego"] = f"https://www.wego.com/flights/{from_code}/{to_code}/{date}?adults={passengers}&cabin_class=economy&sort=price"
        links["almosafer"] = f"https://www.almosafer.com/en/flights/search?from={from_code}&to={to_code}&date={date}&adults={passengers}&class=Economy"
    if from_region == 'Africa' or to_region == 'Africa':
        links["travelstart"] = f"https://www.travelstart.com/flights/{from_code}/{to_code}/{date}/?adults={passengers}&cabin=economy"

    # Oceania ticket sites
    if from_region == 'Oceania' or to_region == 'Oceania':
        links["webjet"] = f"https://www.webjet.com.au/flights/{from_code}-to-{to_code}/{date}/?adults={passengers}&cabin=Economy"
        links["flightcentre"] = f"https://www.flightcentre.com.au/flights/{from_code}/{to_code}/{date}?adults={passengers}"

    return links


def _get_primary_booking_platform(from_code: str, to_code: str) -> str:
    """Pick the best primary booking platform based on route region."""
    from_info = AIRPORT_BY_CODE.get(from_code, {})
    to_info = AIRPORT_BY_CODE.get(to_code, {})
    from_region = from_info.get('region', '')
    to_region = to_info.get('region', '')
    from_country = from_info.get('country', '')

    # Region-specific primaries
    if from_country in ['Norway', 'Sweden', 'Denmark', 'Finland']:
        return 'norwegian'
    if from_region == 'Asia':
        return 'trip_com'
    if from_region == 'Europe':
        return 'opodo'
    if from_region == 'Middle East':
        return 'wego'
    if from_region == 'Oceania':
        return 'webjet'
    if from_country in ['Brazil']:
        return 'decolar'
    if from_region in ['North America', 'South America']:
        return 'kayak'
    return 'google_flights'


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
    ticket_type: str  # "flight" or "hotel"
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
    return {"message": "AI Flight & Hotel Finder API"}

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


def _get_regional_context(from_code: str, to_code: str) -> str:
    from_airport = AIRPORT_BY_CODE.get(from_code, {})
    to_airport = AIRPORT_BY_CODE.get(to_code, {})
    from_country = from_airport.get("country", "")
    to_country = to_airport.get("country", "")
    sites = set()
    for country in [from_country, to_country]:
        if country in REGIONAL_SITES:
            sites.update(REGIONAL_SITES[country])
    context = f"Departure: {from_airport.get('city', from_code)}, {from_country}. Arrival: {to_airport.get('city', to_code)}, {to_country}.\n"
    if sites:
        context += f"Airlines that operate this route region: {', '.join(sorted(sites))}\n"
    return context


@api_router.post("/flights/search")
async def search_flights(req: FlightSearchRequest):
    logger.info(f"Flight search: {req.from_airport} -> {req.to_airport} on {req.departure_date}")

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

    regional_ctx = _get_regional_context(req.from_airport, req.to_airport)
    is_round_trip = req.trip_type == "round_trip" and req.return_date

    # Build real booking links
    booking_links = _build_booking_links(
        req.from_airport, req.to_airport, req.departure_date,
        req.passengers, req.return_date if is_round_trip else None
    )

    leg_instruction = ""
    if is_round_trip:
        leg_instruction = f'ROUND TRIP. Return flights with "leg":"outbound" ({req.from_airport}->{req.to_airport}, {req.departure_date}) and "leg":"return" ({req.to_airport}->{req.from_airport}, {req.return_date}). 6 outbound + 6 return.'
    else:
        leg_instruction = f'ONE-WAY. 8 flights. All "leg":"outbound".'

    system_msg = f"""You are a flight search engine. {regional_ctx}
{leg_instruction}
Return ONLY a JSON array. Each flight:
{{"airline":"Name","flight_number":"XX1234","departure_time":"HH:MM","arrival_time":"HH:MM","duration":"Xh Ym","stops":0,"stop_cities":[],"price":199,"currency":"USD","cabin_class":"economy","aircraft":"Boeing 737","departure_airport":"{req.from_airport}","arrival_airport":"{req.to_airport}","baggage":"1 carry-on included","refundable":false,"leg":"outbound"}}

Use REAL airlines that actually fly this route. Realistic current market prices. Sort cheapest first per leg.
Do NOT include any booking_url field - URLs will be added separately.
Focus on accuracy: real airline names, real flight number formats, realistic times and prices."""

    from_info = AIRPORT_BY_CODE.get(req.from_airport, {"city": req.from_airport})
    to_info = AIRPORT_BY_CODE.get(req.to_airport, {"city": req.to_airport})
    user_msg = f"Flights from {from_info.get('city', req.from_airport)} ({req.from_airport}) to {to_info.get('city', req.to_airport)} ({req.to_airport}), {req.departure_date}, {req.passengers} pax, {req.cabin_class}."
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

        # Attach REAL working booking links to each flight
        for flight in flights:
            flight["booking_links"] = booking_links
            # Pick best primary platform based on route region
            primary = _get_primary_booking_platform(req.from_airport, req.to_airport)
            flight["booking_url"] = booking_links.get(primary, booking_links.get("google_flights", ""))
            flight["primary_platform"] = primary

        return {"flights": flights, "search_id": search_record.id, "booking_links": booking_links}
    except json.JSONDecodeError:
        logger.error(f"JSON parse error")
        return {"flights": [], "error": "Failed to parse flight results", "booking_links": booking_links}
    except Exception as e:
        logger.error(f"Flight search error: {e}")
        return {"flights": [], "error": str(e)}


@api_router.post("/hotels/search")
async def search_hotels(req: HotelSearchRequest):
    logger.info(f"Hotel search: {req.city}, {req.check_in} to {req.check_out}")

    city_encoded = quote(req.city)

    hotel_booking_links = {
        "booking_com": f"https://www.booking.com/searchresults.html?ss={city_encoded}&checkin={req.check_in}&checkout={req.check_out}&group_adults={req.guests}&no_rooms=1&order=price",
        "hotels_com": f"https://www.hotels.com/search.do?q-destination={city_encoded}&q-check-in={req.check_in}&q-check-out={req.check_out}&q-rooms=1&q-room-0-adults={req.guests}",
        "expedia": f"https://www.expedia.com/Hotel-Search?destination={city_encoded}&startDate={req.check_in}&endDate={req.check_out}&rooms=1&adults={req.guests}&sort=PRICE_LOW_TO_HIGH",
        "agoda": f"https://www.agoda.com/search?city={city_encoded}&checkIn={req.check_in}&checkOut={req.check_out}&rooms=1&adults={req.guests}&sort=priceLowToHigh",
        "trivago": f"https://www.trivago.com/en-US/srl?search={city_encoded}&aDateRange%5Barr%5D={req.check_in}&aDateRange%5Bdep%5D={req.check_out}&aPriceRange%5Bfrom%5D=0&aPriceRange%5Bto%5D=0&iRoomType=7&cOverallLi498=&iIncludeAll=0&aPartner=&iViewType=0&bIsSeo498=false&sortingId=1&slideou498=&nRooms=1&nAdults={req.guests}",
    }

    system_msg = f"""You are a hotel search engine. Return ONLY a JSON array. 8 hotels sorted cheapest first.
Each hotel:
{{"name":"Hotel Name","rating":4.2,"stars":3,"price_per_night":89,"total_price":178,"currency":"USD","address":"123 Main St","amenities":["Free WiFi","Pool"],"distance_to_center":"1.2 km","free_cancellation":true,"breakfast_included":false}}

Use REAL hotel names that exist in {req.city}. Realistic prices. Sort cheapest first.
Do NOT include any booking_url field - URLs will be added separately."""

    user_msg = f"Cheapest hotels in {req.city}, {req.check_in} to {req.check_out}, {req.guests} guests."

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

        # Attach real booking links
        for hotel in hotels:
            hotel_name_encoded = quote(hotel.get("name", ""))
            hotel["booking_links"] = {
                "booking_com": f"https://www.booking.com/searchresults.html?ss={hotel_name_encoded}+{city_encoded}&checkin={req.check_in}&checkout={req.check_out}&group_adults={req.guests}&no_rooms=1",
                "hotels_com": f"https://www.hotels.com/search.do?q-destination={hotel_name_encoded}+{city_encoded}&q-check-in={req.check_in}&q-check-out={req.check_out}&q-rooms=1&q-room-0-adults={req.guests}",
                "expedia": f"https://www.expedia.com/Hotel-Search?destination={hotel_name_encoded}+{city_encoded}&startDate={req.check_in}&endDate={req.check_out}&rooms=1&adults={req.guests}",
                "agoda": f"https://www.agoda.com/search?city={hotel_name_encoded}+{city_encoded}&checkIn={req.check_in}&checkOut={req.check_out}&rooms=1&adults={req.guests}",
            }
            hotel["booking_url"] = hotel["booking_links"]["booking_com"]

        return {"hotels": hotels, "booking_links": hotel_booking_links}
    except json.JSONDecodeError:
        logger.error(f"JSON parse error")
        return {"hotels": [], "error": "Failed to parse hotel results"}
    except Exception as e:
        logger.error(f"Hotel search error: {e}")
        return {"hotels": [], "error": str(e)}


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
