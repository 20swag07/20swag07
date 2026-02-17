#!/usr/bin/env python3
"""
Backend API Testing for Amadeus Flight Search Integration
Tests all backend endpoints with real data and future dates as required by Amadeus test environment.
"""

import requests
import json
import sys
from datetime import datetime, timedelta
from typing import Dict, Any, List

# Backend URL from frontend environment
BASE_URL = "https://travelease-143.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.test_results = []
        self.saved_ticket_id = None
        
    def log_test(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")
        if not success and response_data:
            print(f"   Response: {response_data}")
        print()

    def test_health_check(self):
        """Test GET /api/ - Health check"""
        try:
            response = self.session.get(f"{self.base_url}/")
            
            if response.status_code == 200:
                data = response.json()
                if "amadeus_enabled" in data and data["amadeus_enabled"] is True:
                    self.log_test("Health Check", True, f"API healthy, Amadeus enabled: {data['amadeus_enabled']}", data)
                else:
                    self.log_test("Health Check", False, f"Amadeus not enabled or missing in response", data)
            else:
                self.log_test("Health Check", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Health Check", False, f"Request failed: {str(e)}")

    def test_get_all_airports(self):
        """Test GET /api/airports - Get all airports"""
        try:
            response = self.session.get(f"{self.base_url}/airports")
            
            if response.status_code == 200:
                airports = response.json()
                if isinstance(airports, list) and len(airports) >= 300:
                    self.log_test("Get All Airports", True, f"Retrieved {len(airports)} airports (expected 300+)")
                else:
                    self.log_test("Get All Airports", False, f"Expected 300+ airports, got {len(airports) if isinstance(airports, list) else 'non-list'}")
            else:
                self.log_test("Get All Airports", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Get All Airports", False, f"Request failed: {str(e)}")

    def test_search_airports(self):
        """Test GET /api/airports/search?q=JFK - Search airports"""
        try:
            response = self.session.get(f"{self.base_url}/airports/search?q=JFK")
            
            if response.status_code == 200:
                results = response.json()
                if isinstance(results, list) and len(results) > 0:
                    # Check if JFK is in results
                    jfk_found = any(airport.get('code') == 'JFK' for airport in results)
                    if jfk_found:
                        self.log_test("Search Airports", True, f"Found {len(results)} airports including JFK")
                    else:
                        self.log_test("Search Airports", False, f"JFK not found in {len(results)} results", results)
                else:
                    self.log_test("Search Airports", False, "No airports found for JFK search", results)
            else:
                self.log_test("Search Airports", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Search Airports", False, f"Request failed: {str(e)}")

    def test_flight_search_mad_ath(self):
        """Test POST /api/flights/search - MAD to ATH (known working route)"""
        future_date = (datetime.now() + timedelta(days=45)).strftime("%Y-%m-%d")
        
        payload = {
            "from_airport": "MAD",
            "to_airport": "ATH",
            "departure_date": future_date,
            "passengers": 1,
            "trip_type": "one_way"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/flights/search", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                flights = data.get('flights', [])
                
                if len(flights) > 0:
                    # Verify flight structure
                    flight = flights[0]
                    required_fields = ['airline', 'flight_number', 'departure_time', 'arrival_time', 'price', 'booking_url', 'booking_links', 'source']
                    missing_fields = [field for field in required_fields if field not in flight]
                    
                    if not missing_fields:
                        # Check booking links
                        booking_links = flight.get('booking_links', {})
                        expected_platforms = ['google_flights', 'kayak', 'momondo', 'expedia', 'trip_com']
                        missing_platforms = [platform for platform in expected_platforms if platform not in booking_links]
                        
                        if not missing_platforms and flight.get('source') == 'amadeus':
                            self.log_test("Flight Search MAD-ATH", True, 
                                        f"Found {len(flights)} flights, source: {flight.get('source')}, airline: {flight.get('airline')}, price: ${flight.get('price')}")
                        else:
                            self.log_test("Flight Search MAD-ATH", False, 
                                        f"Missing platforms: {missing_platforms} or wrong source: {flight.get('source')}", flight)
                    else:
                        self.log_test("Flight Search MAD-ATH", False, f"Missing required fields: {missing_fields}", flight)
                else:
                    error_msg = data.get('error', 'No flights returned')
                    self.log_test("Flight Search MAD-ATH", False, f"No flights found: {error_msg}", data)
            else:
                self.log_test("Flight Search MAD-ATH", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Flight Search MAD-ATH", False, f"Request failed: {str(e)}")

    def test_flight_search_nyc_lax(self):
        """Test POST /api/flights/search - NYC to LAX (popular US route)"""
        future_date = (datetime.now() + timedelta(days=50)).strftime("%Y-%m-%d")
        
        payload = {
            "from_airport": "NYC",
            "to_airport": "LAX",
            "departure_date": future_date,
            "passengers": 1,
            "trip_type": "one_way"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/flights/search", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                flights = data.get('flights', [])
                
                if len(flights) > 0:
                    flight = flights[0]
                    # Check for US airlines
                    airline = flight.get('airline', '')
                    us_airlines = ['JetBlue', 'Delta', 'United', 'American', 'Southwest']
                    has_us_airline = any(us_airline in airline for us_airline in us_airlines)
                    
                    booking_url = flight.get('booking_url', '')
                    is_valid_url = booking_url.startswith('http') and ('kayak.com' in booking_url or 'google.com' in booking_url)
                    
                    if has_us_airline and is_valid_url:
                        self.log_test("Flight Search NYC-LAX", True, 
                                    f"Found {len(flights)} flights with US airlines, booking URL: {booking_url[:50]}...")
                    else:
                        self.log_test("Flight Search NYC-LAX", False, 
                                    f"Expected US airline and valid booking URL. Got airline: {airline}, URL: {booking_url}")
                else:
                    error_msg = data.get('error', 'No flights returned')
                    self.log_test("Flight Search NYC-LAX", False, f"No flights found: {error_msg}", data)
            else:
                self.log_test("Flight Search NYC-LAX", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Flight Search NYC-LAX", False, f"Request failed: {str(e)}")

    def test_flight_search_round_trip(self):
        """Test POST /api/flights/search - Round trip LHR to CDG"""
        departure_date = (datetime.now() + timedelta(days=60)).strftime("%Y-%m-%d")
        return_date = (datetime.now() + timedelta(days=67)).strftime("%Y-%m-%d")
        
        payload = {
            "from_airport": "LHR",
            "to_airport": "CDG",
            "departure_date": departure_date,
            "return_date": return_date,
            "passengers": 2,
            "trip_type": "round_trip"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/flights/search", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                flights = data.get('flights', [])
                
                if len(flights) > 0:
                    # Check for both outbound and return flights
                    outbound_flights = [f for f in flights if f.get('leg') == 'outbound']
                    return_flights = [f for f in flights if f.get('leg') == 'return']
                    
                    if len(outbound_flights) > 0 and len(return_flights) > 0:
                        self.log_test("Flight Search Round Trip", True, 
                                    f"Found {len(outbound_flights)} outbound and {len(return_flights)} return flights")
                    else:
                        self.log_test("Flight Search Round Trip", False, 
                                    f"Missing flight legs. Outbound: {len(outbound_flights)}, Return: {len(return_flights)}", flights)
                else:
                    error_msg = data.get('error', 'No flights returned')
                    self.log_test("Flight Search Round Trip", False, f"No flights found: {error_msg}", data)
            else:
                self.log_test("Flight Search Round Trip", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Flight Search Round Trip", False, f"Request failed: {str(e)}")

    def test_save_ticket(self):
        """Test POST /api/saved - Save a ticket"""
        payload = {
            "ticket_type": "flight",
            "data": {
                "airline": "Test Airline",
                "price": 150,
                "route": "JFK-LAX",
                "date": "2026-03-20"
            }
        }
        
        try:
            response = self.session.post(f"{self.base_url}/saved", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if "id" in data and "message" in data:
                    self.saved_ticket_id = data["id"]  # Store for deletion test
                    self.log_test("Save Ticket", True, f"Ticket saved with ID: {data['id']}")
                else:
                    self.log_test("Save Ticket", False, "Missing id or message in response", data)
            else:
                self.log_test("Save Ticket", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Save Ticket", False, f"Request failed: {str(e)}")

    def test_get_saved_tickets(self):
        """Test GET /api/saved - Get saved tickets"""
        try:
            response = self.session.get(f"{self.base_url}/saved")
            
            if response.status_code == 200:
                tickets = response.json()
                if isinstance(tickets, list):
                    # Check if our saved ticket is in the list
                    if self.saved_ticket_id:
                        ticket_found = any(ticket.get('id') == self.saved_ticket_id for ticket in tickets)
                        if ticket_found:
                            self.log_test("Get Saved Tickets", True, f"Retrieved {len(tickets)} tickets including our test ticket")
                        else:
                            self.log_test("Get Saved Tickets", False, f"Test ticket not found in {len(tickets)} tickets")
                    else:
                        self.log_test("Get Saved Tickets", True, f"Retrieved {len(tickets)} saved tickets")
                else:
                    self.log_test("Get Saved Tickets", False, "Response is not a list", tickets)
            else:
                self.log_test("Get Saved Tickets", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Get Saved Tickets", False, f"Request failed: {str(e)}")

    def test_delete_saved_ticket(self):
        """Test DELETE /api/saved/{ticket_id} - Delete a saved ticket"""
        if not self.saved_ticket_id:
            self.log_test("Delete Saved Ticket", False, "No saved ticket ID available for deletion")
            return
            
        try:
            response = self.session.delete(f"{self.base_url}/saved/{self.saved_ticket_id}")
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("Delete Saved Ticket", True, f"Ticket deleted: {data['message']}")
                else:
                    self.log_test("Delete Saved Ticket", False, "Missing message in response", data)
            else:
                self.log_test("Delete Saved Ticket", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Delete Saved Ticket", False, f"Request failed: {str(e)}")

    def test_get_search_history(self):
        """Test GET /api/searches - Get search history"""
        try:
            response = self.session.get(f"{self.base_url}/searches")
            
            if response.status_code == 200:
                searches = response.json()
                if isinstance(searches, list):
                    # Should have searches from our flight search tests
                    if len(searches) >= 3:  # We made 3 flight searches
                        self.log_test("Get Search History", True, f"Retrieved {len(searches)} search records")
                    else:
                        self.log_test("Get Search History", False, f"Expected at least 3 searches, got {len(searches)}")
                else:
                    self.log_test("Get Search History", False, "Response is not a list", searches)
            else:
                self.log_test("Get Search History", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_test("Get Search History", False, f"Request failed: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print(f"🚀 Starting Backend API Tests")
        print(f"Base URL: {self.base_url}")
        print("=" * 60)
        
        # Test in order
        self.test_health_check()
        self.test_get_all_airports()
        self.test_search_airports()
        self.test_flight_search_mad_ath()
        self.test_flight_search_nyc_lax()
        self.test_flight_search_round_trip()
        self.test_save_ticket()
        self.test_get_saved_tickets()
        self.test_delete_saved_ticket()
        self.test_get_search_history()
        
        # Summary
        print("=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result['success'])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if total - passed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"  - {result['test']}: {result['details']}")
        
        return passed == total

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)