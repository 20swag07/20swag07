#!/usr/bin/env python3
import requests
import json
from datetime import datetime, timedelta

# Test a flight search to get booking URLs
future_date = (datetime.now() + timedelta(days=45)).strftime('%Y-%m-%d')
payload = {
    'from_airport': 'MAD',
    'to_airport': 'ATH', 
    'departure_date': future_date,
    'passengers': 1,
    'trip_type': 'one_way'
}

response = requests.post('https://travelease-143.preview.emergentagent.com/api/flights/search', json=payload)
data = response.json()

if data.get('flights'):
    flight = data['flights'][0]
    print('✅ Sample Flight Data:')
    print(f'  Airline: {flight.get("airline")}')
    print(f'  Price: ${flight.get("price")}')
    print(f'  Source: {flight.get("source")}')
    print(f'  Booking URL: {flight.get("booking_url")[:80]}...')
    
    booking_links = flight.get('booking_links', {})
    print(f'\n✅ Available Booking Platforms:')
    for platform, url in booking_links.items():
        print(f'  {platform}: {url[:60]}...')
else:
    print('❌ No flights found')
    print(f'Response: {json.dumps(data, indent=2)[:500]}...')