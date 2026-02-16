import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Plane,
  Clock,
  ArrowRight,
  ExternalLink,
  Hotel,
  Star,
  MapPin,
  Wifi,
  Coffee,
  Waves,
  Check,
  AlertCircle,
} from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Flight {
  airline: string;
  airline_code: string;
  flight_number: string;
  departure_time: string;
  arrival_time: string;
  duration: string;
  stops: number;
  stop_cities: string[];
  price: number;
  currency: string;
  cabin_class: string;
  aircraft: string;
  booking_url: string;
  departure_airport: string;
  arrival_airport: string;
  baggage: string;
  refundable: boolean;
}

interface HotelItem {
  name: string;
  rating: number;
  stars: number;
  price_per_night: number;
  total_price: number;
  currency: string;
  address: string;
  amenities: string[];
  booking_url: string;
  distance_to_center: string;
  free_cancellation: boolean;
  breakfast_included: boolean;
}

export default function ResultsScreen() {
  const router = useRouter();
  const { searchParams, fromCity, toCity } = useLocalSearchParams<{
    searchParams: string;
    fromCity: string;
    toCity: string;
  }>();

  const [flights, setFlights] = useState<Flight[]>([]);
  const [hotels, setHotels] = useState<HotelItem[]>([]);
  const [loadingFlights, setLoadingFlights] = useState(true);
  const [loadingHotels, setLoadingHotels] = useState(false);
  const [activeTab, setActiveTab] = useState<'flights' | 'hotels'>('flights');
  const [flightError, setFlightError] = useState('');
  const [hotelError, setHotelError] = useState('');

  const params = searchParams ? JSON.parse(searchParams) : {};

  useEffect(() => {
    searchFlights();
    if (params.include_hotels) {
      searchHotels();
    }
  }, []);

  const searchFlights = async () => {
    setLoadingFlights(true);
    setFlightError('');
    try {
      const res = await fetch(`${API_URL}/api/flights/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.error) {
        setFlightError(data.error);
      }
      setFlights(data.flights || []);
    } catch (e) {
      setFlightError('Failed to search flights. Please try again.');
      console.error('Flight search error:', e);
    } finally {
      setLoadingFlights(false);
    }
  };

  const searchHotels = async () => {
    setLoadingHotels(true);
    setHotelError('');
    try {
      const res = await fetch(`${API_URL}/api/hotels/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: toCity || params.to_airport,
          check_in: params.departure_date,
          check_out: params.return_date || params.departure_date,
          guests: params.passengers,
        }),
      });
      const data = await res.json();
      if (data.error) {
        setHotelError(data.error);
      }
      setHotels(data.hotels || []);
    } catch (e) {
      setHotelError('Failed to search hotels. Please try again.');
      console.error('Hotel search error:', e);
    } finally {
      setLoadingHotels(false);
    }
  };

  const openBookingUrl = (url: string) => {
    Linking.openURL(url).catch((err) => console.error('Cannot open URL:', err));
  };

  const getStopsLabel = (stops: number) => {
    if (stops === 0) return 'Direct';
    if (stops === 1) return '1 stop';
    return `${stops} stops`;
  };

  const renderFlightCard = ({ item, index }: { item: Flight; index: number }) => (
    <View testID={`flight-card-${index}`} style={styles.flightCard}>
      {index === 0 && (
        <View style={styles.cheapestBadge}>
          <Text style={styles.cheapestText}>CHEAPEST</Text>
        </View>
      )}
      <View style={styles.flightHeader}>
        <View style={styles.airlineInfo}>
          <View style={styles.airlineLogo}>
            <Plane color="#3b82f6" size={18} />
          </View>
          <View>
            <Text style={styles.airlineName}>{item.airline}</Text>
            <Text style={styles.flightNumber}>{item.flight_number}</Text>
          </View>
        </View>
        <View style={styles.priceContainer}>
          <Text style={styles.priceLabel}>from</Text>
          <Text style={styles.price}>${item.price}</Text>
          <Text style={styles.pricePerPerson}>/person</Text>
        </View>
      </View>

      <View style={styles.flightRoute}>
        <View style={styles.timeBlock}>
          <Text style={styles.time}>{item.departure_time}</Text>
          <Text style={styles.airportSmall}>{item.departure_airport}</Text>
        </View>
        <View style={styles.routeLine}>
          <View style={styles.routeDot} />
          <View style={styles.routeDash} />
          <View style={styles.stopsInfo}>
            <Text style={styles.duration}>{item.duration}</Text>
            <Text style={[styles.stopsText, item.stops === 0 && styles.directText]}>
              {getStopsLabel(item.stops)}
            </Text>
          </View>
          <View style={styles.routeDash} />
          <View style={styles.routeDot} />
        </View>
        <View style={styles.timeBlock}>
          <Text style={styles.time}>{item.arrival_time}</Text>
          <Text style={styles.airportSmall}>{item.arrival_airport}</Text>
        </View>
      </View>

      <View style={styles.flightMeta}>
        <Text style={styles.metaText}>{item.aircraft}</Text>
        <Text style={styles.metaDot}>·</Text>
        <Text style={styles.metaText}>{item.baggage}</Text>
        {item.refundable && (
          <>
            <Text style={styles.metaDot}>·</Text>
            <Text style={[styles.metaText, styles.refundable]}>Refundable</Text>
          </>
        )}
      </View>

      <TouchableOpacity
        testID={`book-flight-${index}`}
        style={styles.bookBtn}
        onPress={() => openBookingUrl(item.booking_url)}
        activeOpacity={0.8}
      >
        <Text style={styles.bookBtnText}>Book Now</Text>
        <ExternalLink color="#09090b" size={16} />
      </TouchableOpacity>
    </View>
  );

  const getAmenityIcon = (amenity: string) => {
    const lower = amenity.toLowerCase();
    if (lower.includes('wifi')) return <Wifi color="#71717a" size={14} />;
    if (lower.includes('breakfast') || lower.includes('restaurant')) return <Coffee color="#71717a" size={14} />;
    if (lower.includes('pool') || lower.includes('spa')) return <Waves color="#71717a" size={14} />;
    return <Check color="#71717a" size={14} />;
  };

  const renderHotelCard = ({ item, index }: { item: HotelItem; index: number }) => (
    <View testID={`hotel-card-${index}`} style={styles.hotelCard}>
      {index === 0 && (
        <View style={styles.cheapestBadge}>
          <Text style={styles.cheapestText}>BEST VALUE</Text>
        </View>
      )}
      <View style={styles.hotelHeader}>
        <View style={styles.hotelInfo}>
          <Text style={styles.hotelName}>{item.name}</Text>
          <View style={styles.ratingRow}>
            {Array.from({ length: item.stars }).map((_, i) => (
              <Star key={i} color="#f59e0b" size={14} fill="#f59e0b" />
            ))}
            <Text style={styles.ratingText}>{item.rating}</Text>
          </View>
        </View>
        <View style={styles.priceContainer}>
          <Text style={styles.price}>${item.price_per_night}</Text>
          <Text style={styles.pricePerPerson}>/night</Text>
          <Text style={styles.totalPrice}>Total: ${item.total_price}</Text>
        </View>
      </View>

      <View style={styles.hotelLocation}>
        <MapPin color="#71717a" size={14} />
        <Text style={styles.locationText} numberOfLines={1}>{item.address}</Text>
        <Text style={styles.distanceText}>{item.distance_to_center}</Text>
      </View>

      <View style={styles.amenitiesRow}>
        {item.amenities.slice(0, 4).map((amenity, i) => (
          <View key={i} style={styles.amenityBadge}>
            {getAmenityIcon(amenity)}
            <Text style={styles.amenityText}>{amenity}</Text>
          </View>
        ))}
      </View>

      <View style={styles.hotelTags}>
        {item.free_cancellation && (
          <View style={styles.tagBadge}>
            <Check color="#22c55e" size={12} />
            <Text style={[styles.tagText, { color: '#22c55e' }]}>Free cancellation</Text>
          </View>
        )}
        {item.breakfast_included && (
          <View style={styles.tagBadge}>
            <Coffee color="#f59e0b" size={12} />
            <Text style={[styles.tagText, { color: '#f59e0b' }]}>Breakfast included</Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        testID={`book-hotel-${index}`}
        style={styles.bookBtn}
        onPress={() => openBookingUrl(item.booking_url)}
        activeOpacity={0.8}
      >
        <Text style={styles.bookBtnText}>Book Hotel</Text>
        <ExternalLink color="#09090b" size={16} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          testID="back-btn"
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <ArrowLeft color="#fafafa" size={22} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.routeTitle}>
            {fromCity || params.from_airport} → {toCity || params.to_airport}
          </Text>
          <Text style={styles.routeSubtitle}>
            {params.departure_date} · {params.passengers} pax
          </Text>
        </View>
      </View>

      {/* Tabs */}
      {params.include_hotels && (
        <View style={styles.tabBar}>
          <TouchableOpacity
            testID="flights-tab"
            style={[styles.tab, activeTab === 'flights' && styles.tabActive]}
            onPress={() => setActiveTab('flights')}
          >
            <Plane color={activeTab === 'flights' ? '#3b82f6' : '#71717a'} size={18} />
            <Text style={[styles.tabText, activeTab === 'flights' && styles.tabTextActive]}>
              Flights ({flights.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="hotels-tab"
            style={[styles.tab, activeTab === 'hotels' && styles.tabActive]}
            onPress={() => {
              setActiveTab('hotels');
              if (hotels.length === 0 && !loadingHotels) {
                searchHotels();
              }
            }}
          >
            <Hotel color={activeTab === 'hotels' ? '#3b82f6' : '#71717a'} size={18} />
            <Text style={[styles.tabText, activeTab === 'hotels' && styles.tabTextActive]}>
              Hotels ({hotels.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Content */}
      {activeTab === 'flights' ? (
        loadingFlights ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.loadingText}>AI is searching all airlines...</Text>
            <Text style={styles.loadingSubtext}>Finding the cheapest flights worldwide</Text>
          </View>
        ) : flightError && flights.length === 0 ? (
          <View style={styles.errorContainer}>
            <AlertCircle color="#ef4444" size={48} />
            <Text style={styles.errorTitle}>Search Failed</Text>
            <Text style={styles.errorText}>{flightError}</Text>
            <TouchableOpacity testID="retry-flights-btn" style={styles.retryBtn} onPress={searchFlights}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={flights}
            keyExtractor={(_, i) => `flight-${i}`}
            renderItem={renderFlightCard}
            contentContainerStyle={styles.listContainer}
            ListHeaderComponent={
              <Text style={styles.resultCount}>{flights.length} flights found, sorted by price</Text>
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Plane color="#71717a" size={48} />
                <Text style={styles.emptyText}>No flights found for this route</Text>
              </View>
            }
          />
        )
      ) : (
        loadingHotels ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.loadingText}>Finding cheapest hotels...</Text>
            <Text style={styles.loadingSubtext}>Searching all booking platforms</Text>
          </View>
        ) : hotelError && hotels.length === 0 ? (
          <View style={styles.errorContainer}>
            <AlertCircle color="#ef4444" size={48} />
            <Text style={styles.errorTitle}>Search Failed</Text>
            <Text style={styles.errorText}>{hotelError}</Text>
            <TouchableOpacity testID="retry-hotels-btn" style={styles.retryBtn} onPress={searchHotels}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={hotels}
            keyExtractor={(_, i) => `hotel-${i}`}
            renderItem={renderHotelCard}
            contentContainerStyle={styles.listContainer}
            ListHeaderComponent={
              <Text style={styles.resultCount}>{hotels.length} hotels found in {toCity}</Text>
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Hotel color="#71717a" size={48} />
                <Text style={styles.emptyText}>No hotels found</Text>
              </View>
            }
          />
        )
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  routeTitle: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '700',
  },
  routeSubtitle: {
    color: '#71717a',
    fontSize: 13,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#18181b',
  },
  tabActive: {
    backgroundColor: '#1e3a5f',
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  tabText: {
    color: '#71717a',
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#3b82f6',
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  resultCount: {
    color: '#71717a',
    fontSize: 13,
    marginBottom: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
  },
  loadingSubtext: {
    color: '#71717a',
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 20,
  },
  errorTitle: {
    color: '#fafafa',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 8,
  },
  errorText: {
    color: '#a1a1aa',
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  retryText: {
    color: '#fafafa',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    color: '#71717a',
    fontSize: 16,
  },
  // Flight Card
  flightCard: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
    marginBottom: 12,
  },
  cheapestBadge: {
    backgroundColor: '#166534',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  cheapestText: {
    color: '#4ade80',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  flightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  airlineInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  airlineLogo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  airlineName: {
    color: '#fafafa',
    fontSize: 15,
    fontWeight: '600',
  },
  flightNumber: {
    color: '#71717a',
    fontSize: 13,
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  priceLabel: {
    color: '#71717a',
    fontSize: 11,
  },
  price: {
    color: '#fafafa',
    fontSize: 24,
    fontWeight: '700',
  },
  pricePerPerson: {
    color: '#71717a',
    fontSize: 12,
  },
  totalPrice: {
    color: '#a1a1aa',
    fontSize: 12,
    marginTop: 2,
  },
  flightRoute: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  timeBlock: {
    alignItems: 'center',
  },
  time: {
    color: '#fafafa',
    fontSize: 20,
    fontWeight: '700',
  },
  airportSmall: {
    color: '#71717a',
    fontSize: 13,
    marginTop: 2,
  },
  routeLine: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  routeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3b82f6',
  },
  routeDash: {
    flex: 1,
    height: 1,
    backgroundColor: '#3f3f46',
  },
  stopsInfo: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  duration: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '500',
  },
  stopsText: {
    color: '#71717a',
    fontSize: 11,
  },
  directText: {
    color: '#22c55e',
  },
  flightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  metaText: {
    color: '#71717a',
    fontSize: 12,
  },
  metaDot: {
    color: '#3f3f46',
    fontSize: 12,
    marginHorizontal: 6,
  },
  refundable: {
    color: '#22c55e',
  },
  bookBtn: {
    backgroundColor: '#fafafa',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bookBtnText: {
    color: '#09090b',
    fontSize: 16,
    fontWeight: '700',
  },
  // Hotel Card
  hotelCard: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
    marginBottom: 12,
  },
  hotelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  hotelInfo: {
    flex: 1,
    marginRight: 12,
  },
  hotelName: {
    color: '#fafafa',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  hotelLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  locationText: {
    color: '#a1a1aa',
    fontSize: 13,
    flex: 1,
  },
  distanceText: {
    color: '#71717a',
    fontSize: 12,
  },
  amenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  amenityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#27272a',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  amenityText: {
    color: '#a1a1aa',
    fontSize: 12,
  },
  hotelTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
