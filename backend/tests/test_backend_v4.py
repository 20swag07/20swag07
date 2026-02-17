"""Backend API Tests for AI Flight & Hotel Finder V4

Tests V4 features:
- CRITICAL: Real aggregator booking URLs (Skyscanner, Google Flights, Kayak, Trip.com, Momondo)
- Flight search returns booking_links object with 5 platforms
- Each flight has booking_url (Skyscanner) + booking_links
- Hotel search returns booking_links with 4 platforms (Booking.com, Hotels.com, Expedia, Agoda)
- Saved tickets: POST /api/saved, GET /api/saved, DELETE /api/saved/{id}, DELETE /api/saved
- Verify Skyscanner URL format is valid
"""

import pytest
import requests
import time
import os
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get EXPO_PUBLIC_BACKEND_URL
frontend_env = Path(__file__).parent.parent.parent / 'frontend' / '.env'
load_dotenv(frontend_env)

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')


class TestV4BookingLinks:
    """Test V4 real aggregator booking URLs"""

    def test_flight_search_returns_booking_links_with_5_platforms(self, api_client):
        """POST /api/flights/search should return booking_links with all 5 platforms"""
        print("\n⏳ Testing flight search for V4 booking_links (may take 15-20 seconds)...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LAX",
            "departure_date": "2026-04-15",
            "passengers": 2,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "one_way"
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "flights" in data, "Response should contain 'flights' field"
        assert "booking_links" in data, "Response should contain top-level 'booking_links' field"
        assert isinstance(data["flights"], list), "Flights should be a list"
        assert len(data["flights"]) > 0, "Should return at least one flight"
        
        print(f"✓ Flight search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} flights")
        
        # Verify top-level booking_links has 5 platforms
        top_booking_links = data["booking_links"]
        expected_platforms = ["skyscanner", "google_flights", "kayak", "trip_com", "momondo"]
        
        for platform in expected_platforms:
            assert platform in top_booking_links, f"Top-level booking_links should have '{platform}'"
            url = top_booking_links[platform]
            assert url.startswith("https://"), f"{platform} URL should start with https://"
            print(f"  ✓ {platform}: {url[:60]}...")
        
        # Verify each flight has booking_links and booking_url
        first_flight = data["flights"][0]
        assert "booking_links" in first_flight, "Each flight should have booking_links"
        assert "booking_url" in first_flight, "Each flight should have booking_url"
        
        flight_booking_links = first_flight["booking_links"]
        for platform in expected_platforms:
            assert platform in flight_booking_links, f"Flight booking_links should have '{platform}'"
            url = flight_booking_links[platform]
            assert url.startswith("https://"), f"{platform} URL should start with https://"
        
        # Verify booking_url points to Skyscanner
        assert first_flight["booking_url"] == flight_booking_links["skyscanner"], \
            "booking_url should match booking_links.skyscanner"
        
        print(f"  ✓ Primary booking_url points to Skyscanner")
        print(f"  ✓ All 5 platform URLs present in each flight")

    def test_skyscanner_url_format_is_valid(self, api_client):
        """Verify Skyscanner URL has correct format: https://www.skyscanner.com/transport/flights/ORIGIN/DEST/YYMMDD/..."""
        print("\n⏳ Testing Skyscanner URL format...")
        
        payload = {
            "from_airport": "BGO",
            "to_airport": "OSL",
            "departure_date": "2026-03-20",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "one_way"
        }
        
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        skyscanner_url = data["booking_links"]["skyscanner"]
        
        # Verify URL format
        assert skyscanner_url.startswith("https://www.skyscanner.com/transport/flights/"), \
            f"Skyscanner URL should start with 'https://www.skyscanner.com/transport/flights/', got: {skyscanner_url}"
        
        # Verify contains origin and destination
        assert "bgo" in skyscanner_url.lower(), f"URL should contain origin 'bgo': {skyscanner_url}"
        assert "osl" in skyscanner_url.lower(), f"URL should contain destination 'osl': {skyscanner_url}"
        
        # Verify contains date in YYMMDD format (260320 for 2026-03-20)
        assert "260320" in skyscanner_url, f"URL should contain date '260320': {skyscanner_url}"
        
        # Verify contains passengers
        assert "adults=1" in skyscanner_url, f"URL should contain 'adults=1': {skyscanner_url}"
        
        print(f"  ✓ Skyscanner URL format valid: {skyscanner_url[:80]}...")
        print(f"  ✓ Contains origin: BGO (bgo)")
        print(f"  ✓ Contains destination: OSL (osl)")
        print(f"  ✓ Contains date: 260320 (YYMMDD)")
        print(f"  ✓ Contains passengers: adults=1")

    def test_flight_search_round_trip_with_booking_links(self, api_client):
        """Round trip flight search should have return date in booking links"""
        print("\n⏳ Testing round trip booking links...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LHR",
            "departure_date": "2026-05-15",
            "return_date": "2026-05-22",
            "passengers": 2,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "round_trip"
        }
        
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        skyscanner_url = data["booking_links"]["skyscanner"]
        
        # Verify contains both departure and return dates
        assert "260515" in skyscanner_url, f"URL should contain departure date '260515': {skyscanner_url}"
        assert "260522" in skyscanner_url, f"URL should contain return date '260522': {skyscanner_url}"
        assert "rtn=1" in skyscanner_url, f"URL should contain 'rtn=1' for round trip: {skyscanner_url}"
        
        print(f"  ✓ Round trip URL contains departure date: 260515")
        print(f"  ✓ Round trip URL contains return date: 260522")
        print(f"  ✓ Round trip flag: rtn=1")

    def test_hotel_search_returns_booking_links_with_4_platforms(self, api_client):
        """POST /api/hotels/search should return booking_links with 4 platforms"""
        print("\n⏳ Testing hotel search for V4 booking_links (may take 15-20 seconds)...")
        
        payload = {
            "city": "Paris",
            "check_in": "2026-06-10",
            "check_out": "2026-06-15",
            "guests": 2
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/hotels/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "hotels" in data, "Response should contain 'hotels' field"
        assert "booking_links" in data, "Response should contain top-level 'booking_links' field"
        assert isinstance(data["hotels"], list), "Hotels should be a list"
        assert len(data["hotels"]) > 0, "Should return at least one hotel"
        
        print(f"✓ Hotel search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['hotels'])} hotels")
        
        # Verify top-level booking_links has 4 platforms
        top_booking_links = data["booking_links"]
        expected_platforms = ["booking_com", "hotels_com", "expedia", "agoda"]
        
        for platform in expected_platforms:
            assert platform in top_booking_links, f"Top-level booking_links should have '{platform}'"
            url = top_booking_links[platform]
            assert url.startswith("https://"), f"{platform} URL should start with https://"
            print(f"  ✓ {platform}: {url[:60]}...")
        
        # Verify each hotel has booking_links and booking_url
        first_hotel = data["hotels"][0]
        assert "booking_links" in first_hotel, "Each hotel should have booking_links"
        assert "booking_url" in first_hotel, "Each hotel should have booking_url"
        
        hotel_booking_links = first_hotel["booking_links"]
        for platform in expected_platforms:
            assert platform in hotel_booking_links, f"Hotel booking_links should have '{platform}'"
            url = hotel_booking_links[platform]
            assert url.startswith("https://"), f"{platform} URL should start with https://"
        
        # Verify booking_url points to Booking.com
        assert first_hotel["booking_url"] == hotel_booking_links["booking_com"], \
            "booking_url should match booking_links.booking_com"
        
        print(f"  ✓ Primary booking_url points to Booking.com")
        print(f"  ✓ All 4 platform URLs present in each hotel")


class TestV4SavedTickets:
    """Test V4 saved tickets functionality"""

    def test_save_flight_ticket(self, api_client):
        """POST /api/saved should save a flight ticket and return an ID"""
        print("\n⏳ Testing save flight ticket...")
        
        # Create a sample flight data
        flight_data = {
            "airline": "JetBlue",
            "flight_number": "B6123",
            "departure_airport": "JFK",
            "arrival_airport": "LAX",
            "departure_time": "08:00",
            "arrival_time": "11:30",
            "price": 299,
            "duration": "5h 30m",
            "stops": 0,
            "baggage": "1 carry-on included",
            "booking_url": "https://www.skyscanner.com/transport/flights/jfk/lax/260415/",
            "booking_links": {
                "skyscanner": "https://www.skyscanner.com/transport/flights/jfk/lax/260415/",
                "google_flights": "https://www.google.com/travel/flights?q=flights+from+JFK+to+LAX",
                "kayak": "https://www.kayak.com/flights/JFK-LAX/2026-04-15",
                "trip_com": "https://www.trip.com/flights/",
                "momondo": "https://www.momondo.com/flight-search/JFK-LAX/2026-04-15"
            }
        }
        
        payload = {
            "ticket_type": "flight",
            "data": flight_data
        }
        
        response = api_client.post(f"{BASE_URL}/api/saved", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "id" in data, "Response should contain 'id' field"
        assert "message" in data, "Response should contain 'message' field"
        assert len(data["id"]) > 0, "ID should not be empty"
        
        print(f"  ✓ Flight saved with ID: {data['id']}")
        print(f"  ✓ Message: {data['message']}")
        
        # Store ID for cleanup
        return data["id"]

    def test_get_saved_tickets(self, api_client):
        """GET /api/saved should return list of saved tickets"""
        print("\n⏳ Testing get saved tickets...")
        
        # First save a ticket
        flight_data = {
            "airline": "TEST_Delta",
            "flight_number": "DL456",
            "departure_airport": "LAX",
            "arrival_airport": "JFK",
            "price": 350,
            "booking_url": "https://www.skyscanner.com/"
        }
        
        save_response = api_client.post(f"{BASE_URL}/api/saved", json={
            "ticket_type": "flight",
            "data": flight_data
        })
        assert save_response.status_code == 200
        saved_id = save_response.json()["id"]
        
        # Now get all saved tickets
        response = api_client.get(f"{BASE_URL}/api/saved")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one saved ticket"
        
        # Find our saved ticket
        found = False
        for ticket in data:
            if ticket["id"] == saved_id:
                found = True
                assert ticket["ticket_type"] == "flight", "Ticket type should be 'flight'"
                assert "data" in ticket, "Ticket should have 'data' field"
                assert "saved_at" in ticket, "Ticket should have 'saved_at' field"
                assert ticket["data"]["airline"] == "TEST_Delta", "Airline should match"
                print(f"  ✓ Found saved ticket: {ticket['id']}")
                print(f"  ✓ Ticket type: {ticket['ticket_type']}")
                print(f"  ✓ Airline: {ticket['data']['airline']}")
                break
        
        assert found, f"Should find saved ticket with ID {saved_id}"
        
        # Cleanup
        api_client.delete(f"{BASE_URL}/api/saved/{saved_id}")

    def test_delete_saved_ticket_by_id(self, api_client):
        """DELETE /api/saved/{id} should remove a specific saved ticket"""
        print("\n⏳ Testing delete saved ticket by ID...")
        
        # First save a ticket
        hotel_data = {
            "name": "TEST_Hotel Paris",
            "price_per_night": 150,
            "total_price": 750,
            "booking_url": "https://www.booking.com/"
        }
        
        save_response = api_client.post(f"{BASE_URL}/api/saved", json={
            "ticket_type": "hotel",
            "data": hotel_data
        })
        assert save_response.status_code == 200
        saved_id = save_response.json()["id"]
        
        print(f"  ✓ Created test ticket: {saved_id}")
        
        # Verify it exists
        get_response = api_client.get(f"{BASE_URL}/api/saved")
        tickets_before = get_response.json()
        ids_before = [t["id"] for t in tickets_before]
        assert saved_id in ids_before, "Ticket should exist before deletion"
        
        # Delete the ticket
        delete_response = api_client.delete(f"{BASE_URL}/api/saved/{saved_id}")
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}"
        
        delete_data = delete_response.json()
        assert "message" in delete_data, "Response should contain 'message' field"
        print(f"  ✓ Delete response: {delete_data['message']}")
        
        # Verify it's deleted
        get_response_after = api_client.get(f"{BASE_URL}/api/saved")
        tickets_after = get_response_after.json()
        ids_after = [t["id"] for t in tickets_after]
        assert saved_id not in ids_after, "Ticket should not exist after deletion"
        
        print(f"  ✓ Ticket {saved_id} successfully deleted")

    def test_clear_all_saved_tickets(self, api_client):
        """DELETE /api/saved should clear all saved tickets"""
        print("\n⏳ Testing clear all saved tickets...")
        
        # First save multiple tickets
        for i in range(3):
            flight_data = {
                "airline": f"TEST_Airline_{i}",
                "flight_number": f"TEST{i}",
                "price": 100 + i * 50
            }
            api_client.post(f"{BASE_URL}/api/saved", json={
                "ticket_type": "flight",
                "data": flight_data
            })
        
        # Verify tickets exist
        get_response = api_client.get(f"{BASE_URL}/api/saved")
        tickets_before = get_response.json()
        test_tickets_count = len([t for t in tickets_before if t["data"].get("airline", "").startswith("TEST_")])
        assert test_tickets_count >= 3, f"Should have at least 3 test tickets, got {test_tickets_count}"
        print(f"  ✓ Created {test_tickets_count} test tickets")
        
        # Clear all tickets
        clear_response = api_client.delete(f"{BASE_URL}/api/saved")
        assert clear_response.status_code == 200, f"Expected 200, got {clear_response.status_code}"
        
        clear_data = clear_response.json()
        assert "message" in clear_data, "Response should contain 'message' field"
        print(f"  ✓ Clear response: {clear_data['message']}")
        
        # Verify all tickets are cleared
        get_response_after = api_client.get(f"{BASE_URL}/api/saved")
        tickets_after = get_response_after.json()
        assert len(tickets_after) == 0, f"All tickets should be cleared, got {len(tickets_after)} tickets"
        
        print(f"  ✓ All saved tickets cleared successfully")


@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
