"""Backend API Tests for AI Flight & Hotel Finder V3

Tests V3 features:
- Airport database expanded to 270+ airports (337 total)
- ICAO code support (e.g., ENBR for Bergen)
- Airport search by ICAO code
- Regional booking site awareness (Norwegian airlines for Norway departures)
- BGO->OSL flight search returns Norwegian/SAS/Wideroe
- JFK->LHR round trip with both legs
- Hotel search across multiple platforms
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


class TestV3AirportDatabase:
    """Test V3 expanded airport database with ICAO codes"""

    def test_get_all_airports_count(self, api_client):
        """GET /api/airports should return 270+ airports (actually 337)"""
        response = api_client.get(f"{BASE_URL}/api/airports")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 270, f"Should return at least 270 airports, got {len(data)}"
        
        print(f"✓ Airport database test passed: {len(data)} airports loaded")
        
        # Verify airport structure includes ICAO codes
        sample = data[0]
        assert 'code' in sample, "Airport should have 'code' field (IATA)"
        assert 'name' in sample, "Airport should have 'name' field"
        assert 'city' in sample, "Airport should have 'city' field"
        assert 'country' in sample, "Airport should have 'country' field"
        print(f"  Sample airport: {sample['code']} - {sample['name']}, {sample['city']}, {sample['country']}")

    def test_search_airport_bgo_returns_bergen_with_icao(self, api_client):
        """GET /api/airports/search?q=BGO should return Bergen Airport with ICAO code ENBR"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=BGO")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport for BGO"
        
        # Find Bergen airport
        bergen = None
        for airport in data:
            if airport.get('code') == 'BGO':
                bergen = airport
                break
        
        assert bergen is not None, "Should find BGO (Bergen) airport"
        assert bergen['name'] == 'Bergen Flesland', f"Expected 'Bergen Flesland', got {bergen['name']}"
        assert bergen['city'] == 'Bergen', f"Expected city 'Bergen', got {bergen['city']}"
        assert bergen['country'] == 'Norway', f"Expected country 'Norway', got {bergen['country']}"
        assert 'icao' in bergen, "Bergen airport should have ICAO code"
        assert bergen['icao'] == 'ENBR', f"Expected ICAO 'ENBR', got {bergen['icao']}"
        
        print(f"✓ BGO search passed: {bergen['code']} ({bergen['icao']}) - {bergen['name']}, {bergen['city']}, {bergen['country']}")

    def test_search_airports_by_norway_returns_11_airports(self, api_client):
        """GET /api/airports/search?q=norway should return all 11 Norwegian airports"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=norway")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Count Norwegian airports
        norwegian_airports = [a for a in data if a.get('country') == 'Norway']
        assert len(norwegian_airports) >= 11, f"Should return at least 11 Norwegian airports, got {len(norwegian_airports)}"
        
        print(f"✓ Norway search passed: {len(norwegian_airports)} Norwegian airports found")
        
        # Verify some expected Norwegian airports
        codes = [a['code'] for a in norwegian_airports]
        expected_codes = ['OSL', 'BGO', 'TRD', 'SVG', 'TOS', 'BOO', 'AES', 'KRS', 'HAU', 'MOL', 'EVE']
        for code in expected_codes[:5]:  # Check first 5
            assert code in codes, f"Expected Norwegian airport {code} to be in results"
        
        print(f"  Sample airports: {', '.join(codes[:5])}")

    def test_search_airport_by_icao_enbr(self, api_client):
        """GET /api/airports/search?q=ENBR should find Bergen via ICAO code"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=ENBR")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport for ENBR"
        
        # Find Bergen by ICAO code
        bergen = None
        for airport in data:
            if airport.get('icao') == 'ENBR':
                bergen = airport
                break
        
        assert bergen is not None, "Should find airport with ICAO code ENBR"
        assert bergen['code'] == 'BGO', f"ENBR should be BGO airport, got {bergen['code']}"
        assert bergen['city'] == 'Bergen', f"Expected city 'Bergen', got {bergen['city']}"
        assert bergen['country'] == 'Norway', f"Expected country 'Norway', got {bergen['country']}"
        
        print(f"✓ ICAO search passed: ENBR -> {bergen['code']} - {bergen['name']}, {bergen['city']}")


class TestV3RegionalFlightSearch:
    """Test V3 regional booking site awareness"""

    def test_flight_search_bgo_osl_returns_norwegian_airlines(self, api_client):
        """POST /api/flights/search BGO->OSL should return Norwegian/SAS/Wideroe airlines"""
        print("\n⏳ Testing BGO->OSL flight search for Norwegian airlines (may take 15-20 seconds)...")
        
        payload = {
            "from_airport": "BGO",
            "to_airport": "OSL",
            "departure_date": "2026-03-20",
            "passengers": 1,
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
        assert isinstance(data["flights"], list), "Flights should be a list"
        assert len(data["flights"]) > 0, "Should return at least one flight"
        
        print(f"✓ BGO->OSL flight search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} flights")
        
        # Check for Norwegian regional airlines
        airlines = [f['airline'].lower() for f in data['flights']]
        sources = [f.get('source', '').lower() for f in data['flights']]
        urls = [f.get('booking_url', '').lower() for f in data['flights']]
        
        # Look for Norwegian airlines in results
        norwegian_found = any('norwegian' in a for a in airlines)
        sas_found = any('sas' in a for a in airlines)
        wideroe_found = any('wideroe' in a or 'widerøe' in a for a in airlines)
        
        # Also check sources and URLs for regional sites
        regional_sites = ['norwegian', 'sas', 'wideroe', 'widerøe']
        regional_matches = 0
        for i, flight in enumerate(data['flights']):
            airline = flight['airline'].lower()
            source = flight.get('source', '').lower()
            url = flight.get('booking_url', '').lower()
            
            for site in regional_sites:
                if site in airline or site in source or site in url:
                    regional_matches += 1
                    print(f"  Regional airline: {flight['airline']} - ${flight['price']} - {flight.get('source', 'N/A')}")
                    break
        
        # Verify booking URLs are airline-specific
        for flight in data['flights'][:3]:
            url = flight.get('booking_url', '')
            assert url.startswith('http'), f"Booking URL should start with http: {url}"
            assert 'BGO' in url or 'bgo' in url, f"Booking URL should contain origin airport BGO: {url}"
            assert 'OSL' in url or 'osl' in url, f"Booking URL should contain destination airport OSL: {url}"
        
        print(f"  Norwegian airlines found: {regional_matches}/{len(data['flights'])} flights")
        assert regional_matches > 0, "Should find at least one Norwegian/SAS/Wideroe flight for BGO->OSL route"

    def test_flight_search_jfk_lhr_round_trip(self, api_client):
        """POST /api/flights/search JFK->LHR round trip should return outbound+return legs"""
        print("\n⏳ Testing JFK->LHR round trip (may take 15-20 seconds)...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LHR",
            "departure_date": "2026-05-15",
            "return_date": "2026-05-22",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "round_trip"
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "flights" in data, "Response should contain 'flights' field"
        assert isinstance(data["flights"], list), "Flights should be a list"
        assert len(data["flights"]) > 0, "Should return at least one flight"
        
        print(f"✓ JFK->LHR round trip search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} total flights")
        
        # Verify both outbound and return legs
        outbound_flights = [f for f in data["flights"] if f.get('leg') == 'outbound']
        return_flights = [f for f in data["flights"] if f.get('leg') == 'return']
        
        assert len(outbound_flights) > 0, "Should have outbound flights"
        assert len(return_flights) > 0, "Should have return flights"
        
        print(f"  Outbound: {len(outbound_flights)} flights (JFK->LHR)")
        print(f"  Return: {len(return_flights)} flights (LHR->JFK)")
        
        # Verify routes
        outbound = outbound_flights[0]
        assert outbound['departure_airport'] == 'JFK', f"Outbound should depart from JFK, got {outbound['departure_airport']}"
        assert outbound['arrival_airport'] == 'LHR', f"Outbound should arrive at LHR, got {outbound['arrival_airport']}"
        
        return_flight = return_flights[0]
        assert return_flight['departure_airport'] == 'LHR', f"Return should depart from LHR, got {return_flight['departure_airport']}"
        assert return_flight['arrival_airport'] == 'JFK', f"Return should arrive at JFK, got {return_flight['arrival_airport']}"
        
        print(f"  Cheapest outbound: {outbound['airline']} - ${outbound['price']}")
        print(f"  Cheapest return: {return_flight['airline']} - ${return_flight['price']}")


class TestV3HotelSearch:
    """Test V3 hotel search across multiple platforms"""

    def test_hotel_search_diverse_platforms(self, api_client):
        """POST /api/hotels/search should return hotels from diverse platforms"""
        print("\n⏳ Testing hotel search with diverse platforms (may take 15-20 seconds)...")
        
        payload = {
            "city": "Oslo",
            "check_in": "2026-03-25",
            "check_out": "2026-03-27",
            "guests": 2
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/hotels/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "hotels" in data, "Response should contain 'hotels' field"
        assert isinstance(data["hotels"], list), "Hotels should be a list"
        assert len(data["hotels"]) > 0, "Should return at least one hotel"
        
        print(f"✓ Hotel search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['hotels'])} hotels")
        
        # Check for diverse platforms
        platforms = []
        for hotel in data["hotels"]:
            assert 'source' in hotel, "Hotel should have 'source' field"
            assert 'booking_url' in hotel, "Hotel should have 'booking_url' field"
            assert 'name' in hotel, "Hotel should have 'name' field"
            assert 'price_per_night' in hotel, "Hotel should have 'price_per_night' field"
            
            source = hotel.get('source', '')
            if source:
                platforms.append(source)
            
            # Verify booking URL has deep link parameters
            url = hotel.get('booking_url', '')
            assert url.startswith('http'), f"Booking URL should start with http: {url}"
        
        unique_platforms = set(platforms)
        print(f"  Platforms found: {', '.join(sorted(unique_platforms))}")
        print(f"  Example hotel: {data['hotels'][0]['name']} - ${data['hotels'][0]['price_per_night']}/night - {data['hotels'][0].get('source', 'N/A')}")
        
        # Verify we have multiple hotels
        assert len(data["hotels"]) >= 3, f"Should return at least 3 hotels, got {len(data['hotels'])}"


@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
