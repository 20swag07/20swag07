#!/usr/bin/env python3
"""
Comprehensive Backend Testing for Amadeus Flight Booking Pipeline
Tests the complete 3-step booking flow with real future dates.
"""

import requests
import json
import time
from datetime import datetime, timedelta

# Backend URL from environment
BACKEND_URL = "https://travelease-143.preview.emergentagent.com/api"

class AmadeusBookingTester:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
        self.test_results = []
        
    def log_test(self, test_name, success, details="", error=""):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "error": error,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")
        if error:
            print(f"   Error: {error}")
        print()
        
    def test_api_health(self):
        """Test basic API connectivity"""
        try:
            response = self.session.get(f"{BACKEND_URL}/")
            if response.status_code == 200:
                data = response.json()
                amadeus_enabled = data.get('amadeus_enabled', False)
                self.log_test(
                    "API Health Check", 
                    True, 
                    f"API responding. Amadeus enabled: {amadeus_enabled}"
                )
                return amadeus_enabled
            else:
                self.log_test("API Health Check", False, error=f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("API Health Check", False, error=str(e))
            return False
    
    def test_step1_flight_search_oneway(self):
        """Step 1: Test one-way flight search (MAD -> ATH)"""
        try:
            search_data = {
                "from_airport": "MAD",
                "to_airport": "ATH", 
                "departure_date": "2026-04-20",
                "passengers": 1,
                "trip_type": "one_way"
            }
            
            response = self.session.post(f"{BACKEND_URL}/flights/search", json=search_data)
            
            if response.status_code != 200:
                self.log_test("Step 1: One-way Flight Search", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return None
                
            data = response.json()
            
            # Verify response structure
            if 'error' in data:
                self.log_test("Step 1: One-way Flight Search", False, error=data['error'])
                return None
                
            flights = data.get('flights', [])
            if not flights:
                self.log_test("Step 1: One-way Flight Search", False, error="No flights returned")
                return None
                
            # Verify flight data structure
            first_flight = flights[0]
            required_fields = ['amadeus_offer', 'source', 'price', 'airline']
            missing_fields = [f for f in required_fields if f not in first_flight]
            
            if missing_fields:
                self.log_test("Step 1: One-way Flight Search", False, 
                            error=f"Missing fields: {missing_fields}")
                return None
                
            # Verify source is amadeus
            if first_flight.get('source') != 'amadeus':
                self.log_test("Step 1: One-way Flight Search", False, 
                            error=f"Expected source 'amadeus', got '{first_flight.get('source')}'")
                return None
                
            # Verify no booking_url (we use booking API now)
            if 'booking_url' in first_flight:
                self.log_test("Step 1: One-way Flight Search", False, 
                            error="Found booking_url - should use booking API instead")
                return None
                
            self.log_test("Step 1: One-way Flight Search", True, 
                        f"Found {len(flights)} flights. Cheapest: ${first_flight['price']} ({first_flight['airline']})")
            
            return first_flight['amadeus_offer']
            
        except Exception as e:
            self.log_test("Step 1: One-way Flight Search", False, error=str(e))
            return None
    
    def test_step2_price_confirmation(self, amadeus_offer):
        """Step 2: Test price confirmation"""
        if not amadeus_offer:
            self.log_test("Step 2: Price Confirmation", False, error="No amadeus_offer from step 1")
            return None
            
        try:
            price_data = {
                "amadeus_offer": amadeus_offer
            }
            
            response = self.session.post(f"{BACKEND_URL}/flights/price", json=price_data)
            
            if response.status_code != 200:
                self.log_test("Step 2: Price Confirmation", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return None
                
            data = response.json()
            
            # Verify response structure
            required_fields = ['status', 'validated_offer', 'price']
            missing_fields = [f for f in required_fields if f not in data]
            
            if missing_fields:
                self.log_test("Step 2: Price Confirmation", False, 
                            error=f"Missing fields: {missing_fields}")
                return None
                
            if data.get('status') != 'confirmed':
                self.log_test("Step 2: Price Confirmation", False, 
                            error=f"Expected status 'confirmed', got '{data.get('status')}'")
                return None
                
            price_info = data.get('price', {})
            total_price = price_info.get('total')
            
            self.log_test("Step 2: Price Confirmation", True, 
                        f"Price confirmed: ${total_price} {price_info.get('currency', 'USD')}")
            
            return data['validated_offer']
            
        except Exception as e:
            self.log_test("Step 2: Price Confirmation", False, error=str(e))
            return None
    
    def test_step3_create_booking(self, validated_offer):
        """Step 3: Test booking creation"""
        if not validated_offer:
            self.log_test("Step 3: Create Booking", False, error="No validated_offer from step 2")
            return None
            
        try:
            booking_data = {
                "amadeus_offer": validated_offer,
                "travelers": [{
                    "id": "1",
                    "first_name": "John",
                    "last_name": "Doe", 
                    "date_of_birth": "1990-01-15",
                    "gender": "MALE",
                    "email": "john.doe@example.com",
                    "phone": "5551234567",
                    "phone_country_code": "1"
                }]
            }
            
            response = self.session.post(f"{BACKEND_URL}/flights/book", json=booking_data)
            
            if response.status_code != 200:
                self.log_test("Step 3: Create Booking", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return None
                
            data = response.json()
            
            # Verify response structure
            required_fields = ['status', 'pnr', 'booking_details']
            missing_fields = [f for f in required_fields if f not in data]
            
            if missing_fields:
                self.log_test("Step 3: Create Booking", False, 
                            error=f"Missing fields: {missing_fields}")
                return None
                
            if data.get('status') != 'success':
                self.log_test("Step 3: Create Booking", False, 
                            error=f"Expected status 'success', got '{data.get('status')}'")
                return None
                
            pnr = data.get('pnr')
            is_test_mode = data.get('is_test_mode', False)
            
            self.log_test("Step 3: Create Booking", True, 
                        f"Booking created. PNR: {pnr}, Test mode: {is_test_mode}")
            
            return data
            
        except Exception as e:
            self.log_test("Step 3: Create Booking", False, error=str(e))
            return None
    
    def test_get_bookings(self):
        """Test retrieving all bookings"""
        try:
            response = self.session.get(f"{BACKEND_URL}/bookings")
            
            if response.status_code != 200:
                self.log_test("Get Bookings", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return False
                
            bookings = response.json()
            
            if not isinstance(bookings, list):
                self.log_test("Get Bookings", False, error="Expected array of bookings")
                return False
                
            self.log_test("Get Bookings", True, f"Retrieved {len(bookings)} bookings")
            
            # Verify booking structure if any exist
            if bookings:
                booking = bookings[0]
                required_fields = ['pnr', 'status', 'travelers']
                missing_fields = [f for f in required_fields if f not in booking]
                
                if missing_fields:
                    self.log_test("Booking Structure Validation", False, 
                                error=f"Missing fields in booking: {missing_fields}")
                else:
                    self.log_test("Booking Structure Validation", True, 
                                "Booking contains required fields")
            
            return True
            
        except Exception as e:
            self.log_test("Get Bookings", False, error=str(e))
            return False
    
    def test_roundtrip_search(self):
        """Test round-trip flight search (LHR -> CDG)"""
        try:
            search_data = {
                "from_airport": "LHR",
                "to_airport": "CDG",
                "departure_date": "2026-05-01", 
                "return_date": "2026-05-08",
                "passengers": 2,
                "trip_type": "round_trip"
            }
            
            response = self.session.post(f"{BACKEND_URL}/flights/search", json=search_data)
            
            if response.status_code != 200:
                self.log_test("Round-trip Flight Search", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return False
                
            data = response.json()
            
            if 'error' in data:
                self.log_test("Round-trip Flight Search", False, error=data['error'])
                return False
                
            flights = data.get('flights', [])
            is_round_trip = data.get('is_round_trip', False)
            
            if not flights:
                self.log_test("Round-trip Flight Search", False, error="No flights returned")
                return False
                
            if not is_round_trip:
                self.log_test("Round-trip Flight Search", False, 
                            error="is_round_trip flag not set correctly")
                return False
                
            # Check if flights have return segments
            first_flight = flights[0]
            has_return_segments = len(first_flight.get('return_segments', [])) > 0
            
            self.log_test("Round-trip Flight Search", True, 
                        f"Found {len(flights)} round-trip flights. Return segments: {has_return_segments}")
            
            return True
            
        except Exception as e:
            self.log_test("Round-trip Flight Search", False, error=str(e))
            return False
    
    def test_saved_tickets_flow(self):
        """Test complete saved tickets flow"""
        try:
            # Test saving a ticket
            save_data = {
                "ticket_type": "flight",
                "data": {
                    "from": "JFK",
                    "to": "LAX", 
                    "date": "2026-06-15",
                    "price": 299.99,
                    "airline": "JetBlue Airways"
                }
            }
            
            # Save ticket
            response = self.session.post(f"{BACKEND_URL}/saved", json=save_data)
            
            if response.status_code != 200:
                self.log_test("Save Ticket", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return False
                
            save_result = response.json()
            ticket_id = save_result.get('id')
            
            if not ticket_id:
                self.log_test("Save Ticket", False, error="No ticket ID returned")
                return False
                
            self.log_test("Save Ticket", True, f"Ticket saved with ID: {ticket_id}")
            
            # Get saved tickets
            response = self.session.get(f"{BACKEND_URL}/saved")
            
            if response.status_code != 200:
                self.log_test("Get Saved Tickets", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return False
                
            saved_tickets = response.json()
            
            if not isinstance(saved_tickets, list):
                self.log_test("Get Saved Tickets", False, error="Expected array of tickets")
                return False
                
            # Find our saved ticket
            our_ticket = None
            for ticket in saved_tickets:
                if ticket.get('id') == ticket_id:
                    our_ticket = ticket
                    break
                    
            if not our_ticket:
                self.log_test("Get Saved Tickets", False, error="Saved ticket not found in list")
                return False
                
            self.log_test("Get Saved Tickets", True, f"Retrieved {len(saved_tickets)} saved tickets")
            
            # Delete the ticket
            response = self.session.delete(f"{BACKEND_URL}/saved/{ticket_id}")
            
            if response.status_code != 200:
                self.log_test("Delete Saved Ticket", False, 
                            error=f"Status {response.status_code}: {response.text}")
                return False
                
            self.log_test("Delete Saved Ticket", True, f"Ticket {ticket_id} deleted successfully")
            
            return True
            
        except Exception as e:
            self.log_test("Saved Tickets Flow", False, error=str(e))
            return False
    
    def run_complete_test_suite(self):
        """Run the complete Amadeus booking pipeline test"""
        print("🚀 Starting Comprehensive Amadeus Booking Pipeline Tests")
        print("=" * 60)
        
        # Test 1: API Health
        amadeus_enabled = self.test_api_health()
        if not amadeus_enabled:
            print("❌ CRITICAL: Amadeus API not enabled. Cannot proceed with booking tests.")
            return False
        
        # Test 2-4: Complete 3-step booking flow
        print("🔄 Testing Complete 3-Step Amadeus Booking Flow...")
        
        # Step 1: Search flights
        amadeus_offer = self.test_step1_flight_search_oneway()
        
        # Step 2: Confirm price  
        validated_offer = self.test_step2_price_confirmation(amadeus_offer)
        
        # Step 3: Create booking
        booking_result = self.test_step3_create_booking(validated_offer)
        
        # Test 5: Verify booking was stored
        self.test_get_bookings()
        
        # Test 6: Round-trip search
        print("🔄 Testing Round-trip Flight Search...")
        self.test_roundtrip_search()
        
        # Test 7: Saved tickets flow
        print("🔄 Testing Saved Tickets Flow...")
        self.test_saved_tickets_flow()
        
        # Summary
        print("=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for r in self.test_results if r['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests} ✅")
        print(f"Failed: {failed_tests} ❌")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"  - {result['test']}: {result['error']}")
        
        return failed_tests == 0

def main():
    """Main test execution"""
    tester = AmadeusBookingTester()
    success = tester.run_complete_test_suite()
    
    if success:
        print("\n🎉 ALL TESTS PASSED! Amadeus booking pipeline is fully functional.")
    else:
        print("\n⚠️  Some tests failed. Check the details above.")
    
    return success

if __name__ == "__main__":
    main()