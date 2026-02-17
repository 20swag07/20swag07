import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Plane,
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
  Clock,
  Users,
  Briefcase,
  X,
  ChevronRight,
  CheckCircle,
  CreditCard,
} from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface FlightSegment {
  departure_airport: string;
  departure_time: string;
  arrival_airport: string;
  arrival_time: string;
  carrier_code: string;
  flight_number: string;
  duration: string;
}

interface Flight {
  airline: string;
  airline_code: string;
  flight_number: string;
  departure_time: string;
  arrival_time: string;
  departure_date: string;
  duration: string;
  stops: number;
  stop_cities: string[];
  price: number;
  currency: string;
  cabin_class: string;
  aircraft: string;
  departure_airport: string;
  arrival_airport: string;
  baggage: string;
  refundable: boolean;
  segments: FlightSegment[];
  return_segments: FlightSegment[];
  amadeus_offer_id: string;
  amadeus_offer: any;  // Full offer for booking
  search_id: string;
  source: string;
  leg?: string;
  seats_available: number;
  last_ticketing_date: string;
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
  distance_to_center: string;
  free_cancellation: boolean;
  breakfast_included: boolean;
}

const FLIGHT_MESSAGES = [
  'Connecting to Amadeus GDS...',
  'Searching airline inventory worldwide...',
  'Checking Delta, United, American, JetBlue...',
  'Scanning European carriers...',
  'Querying Asian airlines...',
  'Finding real-time availability...',
  'Comparing fares across all airlines...',
  'Retrieving the cheapest options...',
  'Almost there, sorting by lowest price...',
];

function AnimatedLoader({ type }: { type: 'flights' | 'hotels' | 'pricing' | 'booking' }) {
  const messages = type === 'flights' ? FLIGHT_MESSAGES : 
    type === 'pricing' ? ['Confirming availability...', 'Validating price...', 'Checking seat inventory...'] :
    type === 'booking' ? ['Creating your booking...', 'Generating PNR...', 'Confirming with airline...'] :
    ['Searching hotels...'];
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
          <Plane color="#3b82f6" size={22} />
        </Animated.View>
        <Globe color="#3b82f6" size={32} />
        <Animated.View style={{ opacity: Animated.subtract(1, dotAnim) }}>
          <Plane color="#3b82f6" size={22} style={{ transform: [{ scaleX: -1 }] }} />
        </Animated.View>
      </View>
      <ActivityIndicator size="large" color="#3b82f6" style={ls.spinner} />
      <Text style={ls.title}>
        {type === 'flights' ? 'Searching Amadeus GDS' : 
         type === 'pricing' ? 'Confirming Price' :
         type === 'booking' ? 'Creating Booking' : 'Searching'}
      </Text>
      <Animated.View style={{ opacity: fadeAnim }}>
        <Text style={ls.message}>{messages[msgIndex]}</Text>
      </Animated.View>
      <View style={ls.progressBar}><Animated.View style={[ls.progressFill, { opacity: dotAnim }]} /></View>
      <Text style={ls.hint}>
        {type === 'flights' ? 'Getting real-time offers...' : 'Please wait...'}
      </Text>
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

// Booking Modal Component
function BookingModal({ 
  visible, 
  onClose, 
  flight, 
  onConfirm 
}: { 
  visible: boolean; 
  onClose: () => void; 
  flight: Flight | null;
  onConfirm: (travelers: any[]) => void;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');

  const isValid = firstName && lastName && email && phone && dateOfBirth;

  const handleConfirm = () => {
    if (!isValid) return;
    
    onConfirm([{
      id: "1",
      first_name: firstName,
      last_name: lastName,
      email: email,
      phone: phone,
      phone_country_code: "1",
      date_of_birth: dateOfBirth,
      gender: gender,
    }]);
  };

  if (!flight) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={bm.overlay} onPress={onClose}>
          <Pressable style={bm.modal} onPress={() => {}}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={bm.header}>
                <Text style={bm.title}>Complete Your Booking</Text>
                <TouchableOpacity onPress={onClose} style={bm.closeBtn}>
                  <X color="#71717a" size={24} />
                </TouchableOpacity>
              </View>

              {/* Flight Summary */}
              <View style={bm.flightSummary}>
                <View style={bm.summaryRow}>
                  <Plane color="#3b82f6" size={18} />
                  <Text style={bm.summaryText}>{flight.airline} {flight.flight_number}</Text>
                </View>
                <View style={bm.summaryRow}>
                  <Clock color="#71717a" size={16} />
                  <Text style={bm.summaryTextLight}>
                    {flight.departure_airport} {flight.departure_time} → {flight.arrival_airport} {flight.arrival_time}
                  </Text>
                </View>
                <View style={bm.priceRow}>
                  <Text style={bm.priceLabel}>Total Price:</Text>
                  <Text style={bm.priceValue}>${flight.price} {flight.currency}</Text>
                </View>
              </View>

              <Text style={bm.sectionTitle}>Passenger Information</Text>

              <View style={bm.formGroup}>
                <Text style={bm.label}>First Name *</Text>
                <TextInput
                  style={bm.input}
                  placeholder="John"
                  placeholderTextColor="#52525b"
                  value={firstName}
                  onChangeText={setFirstName}
                  autoCapitalize="words"
                />
              </View>

              <View style={bm.formGroup}>
                <Text style={bm.label}>Last Name *</Text>
                <TextInput
                  style={bm.input}
                  placeholder="Doe"
                  placeholderTextColor="#52525b"
                  value={lastName}
                  onChangeText={setLastName}
                  autoCapitalize="words"
                />
              </View>

              <View style={bm.formGroup}>
                <Text style={bm.label}>Date of Birth * (YYYY-MM-DD)</Text>
                <TextInput
                  style={bm.input}
                  placeholder="1990-01-15"
                  placeholderTextColor="#52525b"
                  value={dateOfBirth}
                  onChangeText={setDateOfBirth}
                  keyboardType="numbers-and-punctuation"
                />
              </View>

              <View style={bm.formGroup}>
                <Text style={bm.label}>Gender *</Text>
                <View style={bm.genderRow}>
                  <TouchableOpacity
                    style={[bm.genderBtn, gender === 'MALE' && bm.genderBtnActive]}
                    onPress={() => setGender('MALE')}
                  >
                    <Text style={[bm.genderText, gender === 'MALE' && bm.genderTextActive]}>Male</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[bm.genderBtn, gender === 'FEMALE' && bm.genderBtnActive]}
                    onPress={() => setGender('FEMALE')}
                  >
                    <Text style={[bm.genderText, gender === 'FEMALE' && bm.genderTextActive]}>Female</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={bm.formGroup}>
                <Text style={bm.label}>Email *</Text>
                <TextInput
                  style={bm.input}
                  placeholder="john@example.com"
                  placeholderTextColor="#52525b"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={bm.formGroup}>
                <Text style={bm.label}>Phone *</Text>
                <TextInput
                  style={bm.input}
                  placeholder="5551234567"
                  placeholderTextColor="#52525b"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>

              <TouchableOpacity
                style={[bm.confirmBtn, !isValid && bm.confirmBtnDisabled]}
                onPress={handleConfirm}
                disabled={!isValid}
              >
                <CreditCard color="#09090b" size={20} />
                <Text style={bm.confirmBtnText}>Continue to Payment</Text>
              </TouchableOpacity>

              <Text style={bm.disclaimer}>
                By proceeding, you agree to the fare rules and booking terms. 
                Your card will not be charged until you complete the booking.
              </Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const bm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#18181b', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { color: '#fafafa', fontSize: 20, fontWeight: '700' },
  closeBtn: { padding: 4 },
  flightSummary: { backgroundColor: '#09090b', borderRadius: 12, padding: 16, marginBottom: 20 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  summaryText: { color: '#fafafa', fontSize: 16, fontWeight: '600' },
  summaryTextLight: { color: '#a1a1aa', fontSize: 14 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#27272a' },
  priceLabel: { color: '#71717a', fontSize: 14 },
  priceValue: { color: '#22c55e', fontSize: 20, fontWeight: '700' },
  sectionTitle: { color: '#fafafa', fontSize: 16, fontWeight: '600', marginBottom: 16 },
  formGroup: { marginBottom: 16 },
  label: { color: '#a1a1aa', fontSize: 13, marginBottom: 6 },
  input: { backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', borderRadius: 10, padding: 14, color: '#fafafa', fontSize: 16 },
  genderRow: { flexDirection: 'row', gap: 12 },
  genderBtn: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', alignItems: 'center' },
  genderBtnActive: { backgroundColor: '#1e3a5f', borderColor: '#3b82f6' },
  genderText: { color: '#71717a', fontSize: 14, fontWeight: '600' },
  genderTextActive: { color: '#3b82f6' },
  confirmBtn: { backgroundColor: '#22c55e', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8 },
  confirmBtnDisabled: { opacity: 0.4 },
  confirmBtnText: { color: '#09090b', fontSize: 16, fontWeight: '700' },
  disclaimer: { color: '#52525b', fontSize: 12, textAlign: 'center', marginTop: 16, lineHeight: 18 },
});

// Booking Confirmation Modal
function BookingConfirmationModal({
  visible,
  onClose,
  bookingResult,
}: {
  visible: boolean;
  onClose: () => void;
  bookingResult: any;
}) {
  if (!bookingResult) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={cm.overlay}>
        <View style={cm.modal}>
          <View style={cm.iconContainer}>
            <CheckCircle color="#22c55e" size={64} />
          </View>
          
          <Text style={cm.title}>Booking Confirmed!</Text>
          
          <View style={cm.pnrContainer}>
            <Text style={cm.pnrLabel}>Your Confirmation Number</Text>
            <Text style={cm.pnrValue}>{bookingResult.pnr || bookingResult.booking_id}</Text>
          </View>
          
          <View style={cm.infoList}>
            {bookingResult.next_steps?.map((step: string, index: number) => (
              <View key={index} style={cm.infoItem}>
                <Check color="#22c55e" size={16} />
                <Text style={cm.infoText}>{step}</Text>
              </View>
            ))}
          </View>
          
          <TouchableOpacity style={cm.doneBtn} onPress={onClose}>
            <Text style={cm.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const cm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modal: { backgroundColor: '#18181b', borderRadius: 20, padding: 24, width: '100%', maxWidth: 400, alignItems: 'center' },
  iconContainer: { marginBottom: 16 },
  title: { color: '#fafafa', fontSize: 24, fontWeight: '700', marginBottom: 20 },
  pnrContainer: { backgroundColor: '#09090b', borderRadius: 12, padding: 20, width: '100%', alignItems: 'center', marginBottom: 20 },
  pnrLabel: { color: '#71717a', fontSize: 13, marginBottom: 8 },
  pnrValue: { color: '#3b82f6', fontSize: 28, fontWeight: '700', letterSpacing: 2 },
  infoList: { width: '100%', gap: 12, marginBottom: 24 },
  infoItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  infoText: { color: '#a1a1aa', fontSize: 14, flex: 1 },
  doneBtn: { backgroundColor: '#3b82f6', borderRadius: 12, padding: 16, width: '100%', alignItems: 'center' },
  doneBtnText: { color: '#fafafa', fontSize: 16, fontWeight: '700' },
});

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
  
  // Booking state
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [pricingFlight, setPricingFlight] = useState(false);
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [bookingResult, setBookingResult] = useState<any>(null);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [priceConfirmed, setPriceConfirmed] = useState<any>(null);

  const params = searchParams ? JSON.parse(searchParams) : {};
  const isRoundTrip = params.trip_type === 'round_trip' && params.return_date;

  useEffect(() => {
    searchFlights();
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

  // Step 1: User clicks "Book" - Confirm price first
  const handleBookClick = async (flight: Flight) => {
    setSelectedFlight(flight);
    setPricingFlight(true);
    
    try {
      // Call Amadeus pricing API to confirm the exact offer
      const res = await fetch(`${API_URL}/api/flights/price`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amadeus_offer: flight.amadeus_offer }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        Alert.alert('Price Changed', data.detail || 'This offer is no longer available. Please select another flight.');
        setPricingFlight(false);
        return;
      }
      
      // Price confirmed - show booking modal with validated offer
      setPriceConfirmed(data);
      setSelectedFlight({ ...flight, amadeus_offer: data.validated_offer, price: parseFloat(data.price.total) });
      setPricingFlight(false);
      setShowBookingModal(true);
      
    } catch (error) {
      Alert.alert('Error', 'Could not confirm price. Please try again.');
      setPricingFlight(false);
    }
  };

  // Step 2: User confirms booking with traveler info
  const handleConfirmBooking = async (travelers: any[]) => {
    if (!selectedFlight || !priceConfirmed) return;
    
    setShowBookingModal(false);
    setBookingInProgress(true);
    
    try {
      // Call Amadeus booking API with the validated offer
      const res = await fetch(`${API_URL}/api/flights/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amadeus_offer: priceConfirmed.validated_offer,
          travelers: travelers,
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        Alert.alert('Booking Failed', data.detail || 'Could not complete booking. Please try again.');
        setBookingInProgress(false);
        return;
      }
      
      // Booking successful!
      setBookingResult(data);
      setBookingInProgress(false);
      setShowConfirmationModal(true);
      
    } catch (error) {
      Alert.alert('Error', 'Booking failed. Please try again.');
      setBookingInProgress(false);
    }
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

  const getStopsLabel = (stops: number) => stops === 0 ? 'Direct' : stops === 1 ? '1 stop' : `${stops} stops`;
  const outboundFlights = flights.filter((f) => !f.leg || f.leg === 'outbound');
  const returnFlights = flights.filter((f) => f.leg === 'return');
  const displayFlights = isRoundTrip ? (flightLeg === 'outbound' ? outboundFlights : returnFlights) : flights;

  const renderFlightCard = ({ item, index }: { item: Flight; index: number }) => {
    const isSaved = savingId === `flight-${index}`;
    
    return (
      <View testID={`flight-card-${index}`} style={styles.flightCard}>
        {index === 0 && <View style={styles.cheapestBadge}><Text style={styles.cheapestText}>CHEAPEST</Text></View>}
        
        {/* Airline & Price Header */}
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

        {/* Flight Route */}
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

        {/* Flight Meta */}
        <View style={styles.flightMeta}>
          <Text style={styles.metaText}>{item.aircraft}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>{item.baggage}</Text>
          {item.seats_available > 0 && item.seats_available < 5 && (
            <>
              <Text style={styles.metaDot}>·</Text>
              <Text style={[styles.metaText, { color: '#f59e0b' }]}>{item.seats_available} seats left</Text>
            </>
          )}
        </View>

        {/* Source Badge */}
        <View style={styles.sourceBadge}>
          <Globe color="#3b82f6" size={12} />
          <Text style={styles.sourceText}>Real-time from Amadeus GDS</Text>
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity testID={`save-flight-${index}`} style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
            onPress={() => saveFlight(item, index)} activeOpacity={0.7}>
            <Heart color={isSaved ? '#ef4444' : '#71717a'} size={18} fill={isSaved ? '#ef4444' : 'none'} />
            <Text style={[styles.saveBtnText, isSaved && { color: '#ef4444' }]}>{isSaved ? 'Saved!' : 'Save'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID={`book-flight-${index}`} style={styles.bookBtn}
            onPress={() => handleBookClick(item)} activeOpacity={0.8}>
            <Text style={styles.bookBtnText}>Book This Flight</Text>
            <ChevronRight color="#09090b" size={18} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderHotelCard = ({ item, index }: { item: HotelItem; index: number }) => {
    return (
      <View testID={`hotel-card-${index}`} style={styles.hotelCard}>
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
          </View>
        </View>
        <View style={styles.hotelLocation}>
          <MapPin color="#71717a" size={14} />
          <Text style={styles.locationText} numberOfLines={1}>{item.address}</Text>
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
        <CheckCircle color="#22c55e" size={14} />
        <Text style={styles.infoNoticeText}>Real-time prices from Amadeus GDS. Click "Book" to proceed with the exact flight.</Text>
      </View>
      <Text style={styles.resultCount}>{displayFlights.length} flights found, sorted by price</Text>
    </View>
  );

  // Show loading states
  if (pricingFlight) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AnimatedLoader type="pricing" />
      </SafeAreaView>
    );
  }

  if (bookingInProgress) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AnimatedLoader type="booking" />
      </SafeAreaView>
    );
  }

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
            ListHeaderComponent={<Text style={styles.resultCount}>{hotels.length} hotels found</Text>}
            ListEmptyComponent={<View style={styles.emptyContainer}><Hotel color="#71717a" size={48} /><Text style={styles.emptyText}>Hotel booking coming soon</Text></View>} />
        )
      )}

      {/* Booking Modal */}
      <BookingModal
        visible={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        flight={selectedFlight}
        onConfirm={handleConfirmBooking}
      />

      {/* Booking Confirmation Modal */}
      <BookingConfirmationModal
        visible={showConfirmationModal}
        onClose={() => {
          setShowConfirmationModal(false);
          setBookingResult(null);
          setPriceConfirmed(null);
          setSelectedFlight(null);
        }}
        bookingResult={bookingResult}
      />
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
  infoNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#14532d', borderRadius: 10, padding: 10, marginBottom: 12 },
  infoNoticeText: { color: '#4ade80', fontSize: 13, flex: 1 },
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
  flightMeta: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 2 },
  metaText: { color: '#71717a', fontSize: 12 },
  metaDot: { color: '#3f3f46', fontSize: 12, marginHorizontal: 4 },
  sourceBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  sourceText: { color: '#3b82f6', fontSize: 11, fontWeight: '500' },
  actionRow: { flexDirection: 'row', gap: 10 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#27272a', borderWidth: 1, borderColor: '#3f3f46' },
  saveBtnActive: { borderColor: '#ef4444', backgroundColor: '#1c1917' },
  saveBtnText: { color: '#a1a1aa', fontSize: 14, fontWeight: '600' },
  bookBtn: { flex: 1, backgroundColor: '#22c55e', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  bookBtnText: { color: '#09090b', fontSize: 15, fontWeight: '700' },
  hotelCard: { backgroundColor: '#18181b', borderRadius: 16, borderWidth: 1, borderColor: '#27272a', padding: 16, marginBottom: 12 },
  hotelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  hotelInfo: { flex: 1, marginRight: 12 },
  hotelName: { color: '#fafafa', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { color: '#f59e0b', fontSize: 14, fontWeight: '600', marginLeft: 4 },
  hotelLocation: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationText: { color: '#a1a1aa', fontSize: 13, flex: 1 },
});
