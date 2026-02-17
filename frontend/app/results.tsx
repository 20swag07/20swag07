import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Animated,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Plane,
  ExternalLink,
  Hotel,
  Star,
  MapPin,
  Wifi,
  Coffee,
  Waves,
  Check,
  AlertCircle,
  Globe,
  Heart,
  ChevronDown,
} from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface BookingLinks {
  skyscanner?: string;
  google_flights?: string;
  kayak?: string;
  trip_com?: string;
  momondo?: string;
  booking_com?: string;
  hotels_com?: string;
  expedia?: string;
  agoda?: string;
}

interface Flight {
  airline: string;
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
  booking_links: BookingLinks;
  departure_airport: string;
  arrival_airport: string;
  baggage: string;
  refundable: boolean;
  leg?: string;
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
  booking_links: BookingLinks;
  distance_to_center: string;
  free_cancellation: boolean;
  breakfast_included: boolean;
}

const FLIGHT_MESSAGES = [
  'Scanning airline databases worldwide...',
  'Checking Delta, United, American, JetBlue...',
  'Comparing prices across budget carriers...',
  'Searching Spirit, Frontier, Ryanair, easyJet...',
  'Analyzing fares on regional airlines...',
  'Cross-referencing Skyscanner, Google Flights...',
  'Checking direct airline booking prices...',
  'Finding the absolute cheapest options...',
  'Almost there, sorting by lowest price...',
];
const HOTEL_MESSAGES = [
  'Searching Booking.com, Hotels.com, Expedia...',
  'Checking Agoda, Hostelworld, Trivago...',
  'Comparing hostels, hotels, and apartments...',
  'Finding the best value accommodation...',
  'Cross-referencing prices across platforms...',
  'Almost done, sorting by cheapest first...',
];

function AnimatedLoader({ type }: { type: 'flights' | 'hotels' }) {
  const messages = type === 'flights' ? FLIGHT_MESSAGES : HOTEL_MESSAGES;
  const [msgIndex, setMsgIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const dotAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
        setMsgIndex((prev) => (prev + 1) % messages.length);
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      });
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(dotAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  return (
    <View style={ls.container}>
      <View style={ls.iconRow}>
        <Animated.View style={{ opacity: dotAnim }}>
          {type === 'flights' ? <Plane color="#3b82f6" size={22} /> : <Hotel color="#3b82f6" size={22} />}
        </Animated.View>
        <Globe color="#3b82f6" size={32} />
        <Animated.View style={{ opacity: Animated.subtract(1, dotAnim) }}>
          {type === 'flights' ? <Plane color="#3b82f6" size={22} style={{ transform: [{ scaleX: -1 }] }} /> : <Hotel color="#3b82f6" size={22} />}
        </Animated.View>
      </View>
      <ActivityIndicator size="large" color="#3b82f6" style={ls.spinner} />
      <Text style={ls.title}>{type === 'flights' ? 'Searching All Airlines' : 'Searching All Platforms'}</Text>
      <Animated.View style={{ opacity: fadeAnim }}>
        <Text style={ls.message}>{messages[msgIndex]}</Text>
      </Animated.View>
      <View style={ls.progressBar}><Animated.View style={[ls.progressFill, { opacity: dotAnim }]} /></View>
      <Text style={ls.hint}>This usually takes 10-20 seconds</Text>
    </View>
  );
}
const ls = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  spinner: { marginBottom: 16 },
  title: { color: '#fafafa', fontSize: 20, fontWeight: '700', marginBottom: 8 },
  message: { color: '#a1a1aa', fontSize: 15, textAlign: 'center', minHeight: 20 },
  progressBar: { width: 200, height: 3, backgroundColor: '#27272a', borderRadius: 2, marginTop: 20, overflow: 'hidden' },
  progressFill: { width: '100%', height: '100%', backgroundColor: '#3b82f6' },
  hint: { color: '#52525b', fontSize: 13, marginTop: 12 },
});

const PLATFORM_LABELS: Record<string, string> = {
  google_flights: 'Google Flights',
  kayak: 'Kayak',
  trip_com: 'Trip.com',
  momondo: 'Momondo',
  wego: 'Wego',
  traveloka: 'Traveloka',
  cleartrip: 'Cleartrip',
  makemytrip: 'MakeMyTrip',
  skyticket: 'Skyticket',
  naver_flights: 'Naver Flights',
  opodo: 'Opodo',
  edreams: 'eDreams',
  lastminute: 'lastminute.com',
  norwegian: 'Norwegian',
  sas: 'SAS',
  easyjet: 'easyJet',
  jet2: 'Jet2',
  eurowings: 'Eurowings',
  vueling: 'Vueling',
  cheapoair: 'CheapOair',
  priceline: 'Priceline',
  orbitz: 'Orbitz',
  decolar: 'Decolar',
  volaris: 'Volaris',
  almosafer: 'Almosafer',
  travelstart: 'Travelstart',
  webjet: 'Webjet',
  flightcentre: 'Flight Centre',
  booking_com: 'Booking.com',
  hotels_com: 'Hotels.com',
  expedia: 'Expedia',
  agoda: 'Agoda',
};

const PLATFORM_COLORS: Record<string, string> = {
  google_flights: '#4285f4',
  kayak: '#ff690f',
  trip_com: '#003580',
  momondo: '#ff0069',
  wego: '#00b140',
  traveloka: '#0064d2',
  cleartrip: '#e74c3c',
  makemytrip: '#ef6614',
  skyticket: '#ff4081',
  naver_flights: '#1ec800',
  opodo: '#e91e63',
  edreams: '#f57c00',
  lastminute: '#e91e63',
  norwegian: '#d81b60',
  sas: '#000066',
  easyjet: '#ff6600',
  jet2: '#ffcc00',
  eurowings: '#a4005e',
  vueling: '#ffcc00',
  cheapoair: '#ff4400',
  priceline: '#003b95',
  orbitz: '#0052cc',
  decolar: '#350099',
  volaris: '#59ab27',
  almosafer: '#1a73e8',
  travelstart: '#e64a19',
  webjet: '#e40046',
  flightcentre: '#dc0028',
  booking_com: '#003580',
  hotels_com: '#d32f2f',
  expedia: '#fbce38',
  agoda: '#5392f9',
};

export default function ResultsScreen() {
  const router = useRouter();
  const { searchParams, fromCity, toCity } = useLocalSearchParams<{
    searchParams: string; fromCity: string; toCity: string;
  }>();

  const [flights, setFlights] = useState<Flight[]>([]);
  const [hotels, setHotels] = useState<HotelItem[]>([]);
  const [loadingFlights, setLoadingFlights] = useState(true);
  const [loadingHotels, setLoadingHotels] = useState(false);
  const [activeTab, setActiveTab] = useState<'flights' | 'hotels'>('flights');
  const [flightError, setFlightError] = useState('');
  const [hotelError, setHotelError] = useState('');
  const [flightLeg, setFlightLeg] = useState<'outbound' | 'return'>('outbound');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showLinksFor, setShowLinksFor] = useState<number | null>(null);

  const params = searchParams ? JSON.parse(searchParams) : {};
  const isRoundTrip = params.trip_type === 'round_trip' && params.return_date;

  useEffect(() => {
    searchFlights();
    if (params.include_hotels) searchHotels();
  }, []);

  const searchFlights = async () => {
    setLoadingFlights(true); setFlightError('');
    try {
      const res = await fetch(`${API_URL}/api/flights/search`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.error) setFlightError(data.error);
      setFlights(data.flights || []);
    } catch { setFlightError('Failed to search flights.'); }
    finally { setLoadingFlights(false); }
  };

  const searchHotels = async () => {
    setLoadingHotels(true); setHotelError('');
    try {
      const res = await fetch(`${API_URL}/api/hotels/search`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: toCity || params.to_airport,
          check_in: params.departure_date,
          check_out: params.return_date || params.departure_date,
          guests: params.passengers,
        }),
      });
      const data = await res.json();
      if (data.error) setHotelError(data.error);
      setHotels(data.hotels || []);
    } catch { setHotelError('Failed to search hotels.'); }
    finally { setLoadingHotels(false); }
  };

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const saveFlight = async (flight: Flight, index: number) => {
    setSavingId(`flight-${index}`);
    try {
      await fetch(`${API_URL}/api/saved`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_type: 'flight', data: flight }),
      });
    } catch {}
    finally { setTimeout(() => setSavingId(null), 1500); }
  };

  const saveHotel = async (hotel: HotelItem, index: number) => {
    setSavingId(`hotel-${index}`);
    try {
      await fetch(`${API_URL}/api/saved`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_type: 'hotel', data: hotel }),
      });
    } catch {}
    finally { setTimeout(() => setSavingId(null), 1500); }
  };

  const getStopsLabel = (stops: number) => stops === 0 ? 'Direct' : stops === 1 ? '1 stop' : `${stops} stops`;
  const outboundFlights = flights.filter((f) => !f.leg || f.leg === 'outbound');
  const returnFlights = flights.filter((f) => f.leg === 'return');
  const displayFlights = isRoundTrip ? (flightLeg === 'outbound' ? outboundFlights : returnFlights) : flights;

  const renderBookingPlatforms = (links: BookingLinks) => {
    const platforms = Object.entries(links).filter(([_, url]) => url);
    return (
      <View style={styles.platformList}>
        <Text style={styles.platformTitle}>Book on any platform:</Text>
        {platforms.map(([key, url]) => (
          <TouchableOpacity key={key} testID={`platform-${key}`} style={styles.platformBtn}
            onPress={() => openUrl(url)} activeOpacity={0.7}>
            <View style={[styles.platformDot, { backgroundColor: PLATFORM_COLORS[key] || '#3b82f6' }]} />
            <Text style={styles.platformLabel}>{PLATFORM_LABELS[key] || key}</Text>
            <ExternalLink color="#71717a" size={14} />
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderFlightCard = ({ item, index }: { item: Flight; index: number }) => {
    const isSaved = savingId === `flight-${index}`;
    const showLinks = showLinksFor === index;
    return (
      <View testID={`flight-card-${index}`} style={styles.flightCard}>
        {index === 0 && <View style={styles.cheapestBadge}><Text style={styles.cheapestText}>CHEAPEST</Text></View>}
        <View style={styles.flightHeader}>
          <View style={styles.airlineInfo}>
            <View style={styles.airlineLogo}><Plane color="#3b82f6" size={18} /></View>
            <View style={{ flex: 1 }}>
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
            <View style={styles.routeDot} /><View style={styles.routeDash} />
            <View style={styles.stopsInfo}>
              <Text style={styles.duration}>{item.duration}</Text>
              <Text style={[styles.stopsText, item.stops === 0 && styles.directText]}>{getStopsLabel(item.stops)}</Text>
            </View>
            <View style={styles.routeDash} /><View style={styles.routeDot} />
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
          {item.refundable && <><Text style={styles.metaDot}>·</Text><Text style={[styles.metaText, styles.refundable]}>Refundable</Text></>}
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity testID={`save-flight-${index}`} style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
            onPress={() => saveFlight(item, index)} activeOpacity={0.7}>
            <Heart color={isSaved ? '#ef4444' : '#71717a'} size={18} fill={isSaved ? '#ef4444' : 'none'} />
            <Text style={[styles.saveBtnText, isSaved && { color: '#ef4444' }]}>{isSaved ? 'Saved!' : 'Save'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID={`book-flight-${index}`} style={styles.bookBtn}
            onPress={() => openUrl(item.booking_url || item.booking_links?.kayak || item.booking_links?.google_flights || '')} activeOpacity={0.8}>
            <Text style={styles.bookBtnText}>Book on {PLATFORM_LABELS[item.primary_platform] || 'Kayak'}</Text>
            <ExternalLink color="#09090b" size={16} />
          </TouchableOpacity>
        </View>

        {/* More booking options */}
        <TouchableOpacity testID={`more-options-${index}`} style={styles.moreOptionsBtn}
          onPress={() => setShowLinksFor(showLinks ? null : index)} activeOpacity={0.7}>
          <Text style={styles.moreOptionsText}>{showLinks ? 'Hide booking options' : 'More booking options'}</Text>
          <ChevronDown color="#71717a" size={16} style={showLinks ? { transform: [{ rotate: '180deg' }] } : {}} />
        </TouchableOpacity>

        {showLinks && item.booking_links && renderBookingPlatforms(item.booking_links)}
      </View>
    );
  };

  const renderHotelCard = ({ item, index }: { item: HotelItem; index: number }) => {
    const isSaved = savingId === `hotel-${index}`;
    return (
      <View testID={`hotel-card-${index}`} style={styles.hotelCard}>
        {index === 0 && <View style={styles.cheapestBadge}><Text style={styles.cheapestText}>BEST VALUE</Text></View>}
        <View style={styles.hotelHeader}>
          <View style={styles.hotelInfo}>
            <Text style={styles.hotelName}>{item.name}</Text>
            <View style={styles.ratingRow}>
              {Array.from({ length: Math.min(item.stars || 0, 5) }).map((_, i) => (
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
          {(item.amenities || []).slice(0, 4).map((a, i) => (
            <View key={i} style={styles.amenityBadge}>
              {a.toLowerCase().includes('wifi') ? <Wifi color="#71717a" size={14} /> :
               a.toLowerCase().includes('pool') ? <Waves color="#71717a" size={14} /> :
               a.toLowerCase().includes('breakfast') ? <Coffee color="#71717a" size={14} /> :
               <Check color="#71717a" size={14} />}
              <Text style={styles.amenityText}>{a}</Text>
            </View>
          ))}
        </View>
        <View style={styles.hotelTags}>
          {item.free_cancellation && <View style={styles.tagBadge}><Check color="#22c55e" size={12} /><Text style={[styles.tagText, { color: '#22c55e' }]}>Free cancellation</Text></View>}
          {item.breakfast_included && <View style={styles.tagBadge}><Coffee color="#f59e0b" size={12} /><Text style={[styles.tagText, { color: '#f59e0b' }]}>Breakfast included</Text></View>}
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity testID={`save-hotel-${index}`} style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
            onPress={() => saveHotel(item, index)} activeOpacity={0.7}>
            <Heart color={isSaved ? '#ef4444' : '#71717a'} size={18} fill={isSaved ? '#ef4444' : 'none'} />
            <Text style={[styles.saveBtnText, isSaved && { color: '#ef4444' }]}>{isSaved ? 'Saved!' : 'Save'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID={`book-hotel-${index}`} style={styles.bookBtn}
            onPress={() => openUrl(item.booking_url || item.booking_links?.booking_com || '')} activeOpacity={0.8}>
            <Text style={styles.bookBtnText}>Book on Booking.com</Text>
            <ExternalLink color="#09090b" size={16} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderFlightsHeader = () => (
    <View>
      {isRoundTrip && !loadingFlights && (
        <View style={styles.legToggle}>
          <TouchableOpacity testID="outbound-leg-btn" style={[styles.legBtn, flightLeg === 'outbound' && styles.legBtnActive]}
            onPress={() => setFlightLeg('outbound')}>
            <Text style={[styles.legBtnText, flightLeg === 'outbound' && styles.legBtnTextActive]}>Outbound ({outboundFlights.length})</Text>
            <Text style={styles.legRoute}>{params.from_airport} → {params.to_airport}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="return-leg-btn" style={[styles.legBtn, flightLeg === 'return' && styles.legBtnActive]}
            onPress={() => setFlightLeg('return')}>
            <Text style={[styles.legBtnText, flightLeg === 'return' && styles.legBtnTextActive]}>Return ({returnFlights.length})</Text>
            <Text style={styles.legRoute}>{params.to_airport} → {params.from_airport}</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.infoNotice}>
        <Globe color="#3b82f6" size={14} />
        <Text style={styles.infoNoticeText}>Links open real booking sites with your route pre-selected</Text>
      </View>
      <Text style={styles.resultCount}>{displayFlights.length} flights found, sorted by price</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topHeader}>
        <TouchableOpacity testID="back-btn" style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <ArrowLeft color="#fafafa" size={22} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.routeTitle}>{fromCity || params.from_airport} → {toCity || params.to_airport}</Text>
          <Text style={styles.routeSubtitle}>{params.departure_date}{isRoundTrip ? ` ↔ ${params.return_date}` : ''} · {params.passengers} pax</Text>
        </View>
      </View>

      {params.include_hotels && (
        <View style={styles.tabBar}>
          <TouchableOpacity testID="flights-tab" style={[styles.tab, activeTab === 'flights' && styles.tabActive]}
            onPress={() => setActiveTab('flights')}>
            <Plane color={activeTab === 'flights' ? '#3b82f6' : '#71717a'} size={18} />
            <Text style={[styles.tabText, activeTab === 'flights' && styles.tabTextActive]}>Flights ({flights.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="hotels-tab" style={[styles.tab, activeTab === 'hotels' && styles.tabActive]}
            onPress={() => { setActiveTab('hotels'); if (hotels.length === 0 && !loadingHotels) searchHotels(); }}>
            <Hotel color={activeTab === 'hotels' ? '#3b82f6' : '#71717a'} size={18} />
            <Text style={[styles.tabText, activeTab === 'hotels' && styles.tabTextActive]}>Hotels ({hotels.length})</Text>
          </TouchableOpacity>
        </View>
      )}

      {activeTab === 'flights' ? (
        loadingFlights ? <AnimatedLoader type="flights" /> :
        flightError && flights.length === 0 ? (
          <View style={styles.errorContainer}>
            <AlertCircle color="#ef4444" size={48} />
            <Text style={styles.errorTitle}>Search Failed</Text>
            <Text style={styles.errorText}>{flightError}</Text>
            <TouchableOpacity testID="retry-flights-btn" style={styles.retryBtn} onPress={searchFlights}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList data={displayFlights} keyExtractor={(_, i) => `flight-${i}`}
            renderItem={renderFlightCard} contentContainerStyle={styles.listContainer}
            ListHeaderComponent={renderFlightsHeader}
            ListEmptyComponent={<View style={styles.emptyContainer}><Plane color="#71717a" size={48} /><Text style={styles.emptyText}>No flights found</Text></View>} />
        )
      ) : (
        loadingHotels ? <AnimatedLoader type="hotels" /> :
        hotelError && hotels.length === 0 ? (
          <View style={styles.errorContainer}>
            <AlertCircle color="#ef4444" size={48} />
            <Text style={styles.errorTitle}>Search Failed</Text>
            <Text style={styles.errorText}>{hotelError}</Text>
            <TouchableOpacity testID="retry-hotels-btn" style={styles.retryBtn} onPress={searchHotels}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList data={hotels} keyExtractor={(_, i) => `hotel-${i}`}
            renderItem={renderHotelCard} contentContainerStyle={styles.listContainer}
            ListHeaderComponent={<><View style={styles.infoNotice}><Globe color="#3b82f6" size={14} /><Text style={styles.infoNoticeText}>Links open real booking sites with your hotel pre-selected</Text></View><Text style={styles.resultCount}>{hotels.length} hotels found in {toCity}</Text></>}
            ListEmptyComponent={<View style={styles.emptyContainer}><Hotel color="#71717a" size={48} /><Text style={styles.emptyText}>No hotels found</Text></View>} />
        )
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#09090b' },
  topHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#27272a' },
  backBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  headerInfo: { flex: 1 },
  routeTitle: { color: '#fafafa', fontSize: 18, fontWeight: '700' },
  routeSubtitle: { color: '#71717a', fontSize: 13, marginTop: 2 },
  tabBar: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8, gap: 8, borderBottomWidth: 1, borderBottomColor: '#27272a' },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#18181b' },
  tabActive: { backgroundColor: '#1e3a5f', borderWidth: 1, borderColor: '#3b82f6' },
  tabText: { color: '#71717a', fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#3b82f6' },
  legToggle: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  legBtn: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a', alignItems: 'center' },
  legBtnActive: { backgroundColor: '#1e3a5f', borderColor: '#3b82f6' },
  legBtnText: { color: '#71717a', fontSize: 14, fontWeight: '600' },
  legBtnTextActive: { color: '#3b82f6' },
  legRoute: { color: '#52525b', fontSize: 12, marginTop: 2 },
  infoNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#172554', borderRadius: 10, padding: 10, marginBottom: 12 },
  infoNoticeText: { color: '#93c5fd', fontSize: 13, flex: 1 },
  listContainer: { padding: 16, paddingBottom: 100 },
  resultCount: { color: '#71717a', fontSize: 13, marginBottom: 12 },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20 },
  errorTitle: { color: '#fafafa', fontSize: 20, fontWeight: '700', marginTop: 8 },
  errorText: { color: '#a1a1aa', fontSize: 14, textAlign: 'center' },
  retryBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  retryText: { color: '#fafafa', fontSize: 15, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
  emptyText: { color: '#71717a', fontSize: 16 },
  flightCard: { backgroundColor: '#18181b', borderRadius: 16, borderWidth: 1, borderColor: '#27272a', padding: 16, marginBottom: 12 },
  cheapestBadge: { backgroundColor: '#166534', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 10 },
  cheapestText: { color: '#4ade80', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  flightHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  airlineInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  airlineLogo: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#09090b', alignItems: 'center', justifyContent: 'center' },
  airlineName: { color: '#fafafa', fontSize: 15, fontWeight: '600' },
  flightNumber: { color: '#71717a', fontSize: 13 },
  priceContainer: { alignItems: 'flex-end' },
  priceLabel: { color: '#71717a', fontSize: 11 },
  price: { color: '#fafafa', fontSize: 24, fontWeight: '700' },
  pricePerPerson: { color: '#71717a', fontSize: 12 },
  totalPrice: { color: '#a1a1aa', fontSize: 12, marginTop: 2 },
  flightRoute: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  timeBlock: { alignItems: 'center' },
  time: { color: '#fafafa', fontSize: 20, fontWeight: '700' },
  airportSmall: { color: '#71717a', fontSize: 13, marginTop: 2 },
  routeLine: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  routeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3b82f6' },
  routeDash: { flex: 1, height: 1, backgroundColor: '#3f3f46' },
  stopsInfo: { alignItems: 'center', paddingHorizontal: 8 },
  duration: { color: '#a1a1aa', fontSize: 12, fontWeight: '500' },
  stopsText: { color: '#71717a', fontSize: 11 },
  directText: { color: '#22c55e' },
  flightMeta: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 2 },
  metaText: { color: '#71717a', fontSize: 12 },
  metaDot: { color: '#3f3f46', fontSize: 12, marginHorizontal: 4 },
  refundable: { color: '#22c55e' },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#27272a', borderWidth: 1, borderColor: '#3f3f46' },
  saveBtnActive: { borderColor: '#ef4444', backgroundColor: '#1c1917' },
  saveBtnText: { color: '#a1a1aa', fontSize: 14, fontWeight: '600' },
  bookBtn: { flex: 1, backgroundColor: '#fafafa', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bookBtnText: { color: '#09090b', fontSize: 15, fontWeight: '700' },
  moreOptionsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  moreOptionsText: { color: '#71717a', fontSize: 13, fontWeight: '500' },
  platformList: { backgroundColor: '#09090b', borderRadius: 12, padding: 12, gap: 8 },
  platformTitle: { color: '#a1a1aa', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  platformBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#18181b', borderRadius: 10 },
  platformDot: { width: 8, height: 8, borderRadius: 4 },
  platformLabel: { color: '#fafafa', fontSize: 14, fontWeight: '600', flex: 1 },
  hotelCard: { backgroundColor: '#18181b', borderRadius: 16, borderWidth: 1, borderColor: '#27272a', padding: 16, marginBottom: 12 },
  hotelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  hotelInfo: { flex: 1, marginRight: 12 },
  hotelName: { color: '#fafafa', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { color: '#f59e0b', fontSize: 14, fontWeight: '600', marginLeft: 4 },
  hotelLocation: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  locationText: { color: '#a1a1aa', fontSize: 13, flex: 1 },
  distanceText: { color: '#71717a', fontSize: 12 },
  amenitiesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  amenityBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#27272a', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  amenityText: { color: '#a1a1aa', fontSize: 12 },
  hotelTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  tagBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tagText: { fontSize: 12, fontWeight: '500' },
});
