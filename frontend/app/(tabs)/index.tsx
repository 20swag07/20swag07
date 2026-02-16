import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Pressable,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Plane,
  ArrowRightLeft,
  Calendar,
  Users,
  Hotel,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RotateCcw,
} from 'lucide-react-native';

// ---- Inline Airport Data for instant search ----
const AIRPORTS = [
  { code: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States' },
  { code: 'LAX', name: 'Los Angeles International', city: 'Los Angeles', country: 'United States' },
  { code: 'ORD', name: "O'Hare International", city: 'Chicago', country: 'United States' },
  { code: 'ATL', name: 'Hartsfield-Jackson Atlanta International', city: 'Atlanta', country: 'United States' },
  { code: 'DFW', name: 'Dallas/Fort Worth International', city: 'Dallas', country: 'United States' },
  { code: 'DEN', name: 'Denver International', city: 'Denver', country: 'United States' },
  { code: 'SFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States' },
  { code: 'SEA', name: 'Seattle-Tacoma International', city: 'Seattle', country: 'United States' },
  { code: 'MIA', name: 'Miami International', city: 'Miami', country: 'United States' },
  { code: 'BOS', name: 'Logan International', city: 'Boston', country: 'United States' },
  { code: 'LHR', name: 'Heathrow', city: 'London', country: 'United Kingdom' },
  { code: 'LGW', name: 'Gatwick', city: 'London', country: 'United Kingdom' },
  { code: 'CDG', name: 'Charles de Gaulle', city: 'Paris', country: 'France' },
  { code: 'ORY', name: 'Orly', city: 'Paris', country: 'France' },
  { code: 'FRA', name: 'Frankfurt', city: 'Frankfurt', country: 'Germany' },
  { code: 'MUC', name: 'Munich', city: 'Munich', country: 'Germany' },
  { code: 'AMS', name: 'Schiphol', city: 'Amsterdam', country: 'Netherlands' },
  { code: 'MAD', name: 'Adolfo Suarez Madrid-Barajas', city: 'Madrid', country: 'Spain' },
  { code: 'BCN', name: 'Barcelona-El Prat', city: 'Barcelona', country: 'Spain' },
  { code: 'FCO', name: 'Leonardo da Vinci-Fiumicino', city: 'Rome', country: 'Italy' },
  { code: 'MXP', name: 'Milan Malpensa', city: 'Milan', country: 'Italy' },
  { code: 'IST', name: 'Istanbul', city: 'Istanbul', country: 'Turkey' },
  { code: 'DXB', name: 'Dubai International', city: 'Dubai', country: 'UAE' },
  { code: 'AUH', name: 'Abu Dhabi International', city: 'Abu Dhabi', country: 'UAE' },
  { code: 'DOH', name: 'Hamad International', city: 'Doha', country: 'Qatar' },
  { code: 'SIN', name: 'Changi', city: 'Singapore', country: 'Singapore' },
  { code: 'HKG', name: 'Hong Kong International', city: 'Hong Kong', country: 'China' },
  { code: 'NRT', name: 'Narita International', city: 'Tokyo', country: 'Japan' },
  { code: 'HND', name: 'Haneda', city: 'Tokyo', country: 'Japan' },
  { code: 'ICN', name: 'Incheon International', city: 'Seoul', country: 'South Korea' },
  { code: 'BKK', name: 'Suvarnabhumi', city: 'Bangkok', country: 'Thailand' },
  { code: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia' },
  { code: 'MEL', name: 'Melbourne Tullamarine', city: 'Melbourne', country: 'Australia' },
  { code: 'DEL', name: 'Indira Gandhi International', city: 'New Delhi', country: 'India' },
  { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj International', city: 'Mumbai', country: 'India' },
  { code: 'GRU', name: 'Sao Paulo-Guarulhos', city: 'Sao Paulo', country: 'Brazil' },
  { code: 'MEX', name: 'Benito Juarez International', city: 'Mexico City', country: 'Mexico' },
  { code: 'CUN', name: 'Cancun International', city: 'Cancun', country: 'Mexico' },
  { code: 'YYZ', name: 'Toronto Pearson International', city: 'Toronto', country: 'Canada' },
  { code: 'YVR', name: 'Vancouver International', city: 'Vancouver', country: 'Canada' },
  { code: 'CPT', name: 'Cape Town International', city: 'Cape Town', country: 'South Africa' },
  { code: 'JNB', name: 'O.R. Tambo International', city: 'Johannesburg', country: 'South Africa' },
  { code: 'CAI', name: 'Cairo International', city: 'Cairo', country: 'Egypt' },
  { code: 'NBO', name: 'Jomo Kenyatta International', city: 'Nairobi', country: 'Kenya' },
  { code: 'PEK', name: 'Beijing Capital International', city: 'Beijing', country: 'China' },
  { code: 'PVG', name: 'Shanghai Pudong International', city: 'Shanghai', country: 'China' },
  { code: 'KUL', name: 'Kuala Lumpur International', city: 'Kuala Lumpur', country: 'Malaysia' },
  { code: 'CGK', name: 'Soekarno-Hatta International', city: 'Jakarta', country: 'Indonesia' },
  { code: 'MNL', name: 'Ninoy Aquino International', city: 'Manila', country: 'Philippines' },
  { code: 'LIS', name: 'Humberto Delgado', city: 'Lisbon', country: 'Portugal' },
  { code: 'ZRH', name: 'Zurich', city: 'Zurich', country: 'Switzerland' },
  { code: 'VIE', name: 'Vienna International', city: 'Vienna', country: 'Austria' },
  { code: 'CPH', name: 'Copenhagen', city: 'Copenhagen', country: 'Denmark' },
  { code: 'OSL', name: 'Oslo Gardermoen', city: 'Oslo', country: 'Norway' },
  { code: 'ARN', name: 'Stockholm Arlanda', city: 'Stockholm', country: 'Sweden' },
  { code: 'HEL', name: 'Helsinki-Vantaa', city: 'Helsinki', country: 'Finland' },
  { code: 'ATH', name: 'Athens International', city: 'Athens', country: 'Greece' },
  { code: 'DUB', name: 'Dublin', city: 'Dublin', country: 'Ireland' },
  { code: 'EDI', name: 'Edinburgh', city: 'Edinburgh', country: 'United Kingdom' },
  { code: 'WAW', name: 'Warsaw Chopin', city: 'Warsaw', country: 'Poland' },
  { code: 'PRG', name: 'Vaclav Havel Prague', city: 'Prague', country: 'Czech Republic' },
  { code: 'BUD', name: 'Budapest Ferenc Liszt', city: 'Budapest', country: 'Hungary' },
  { code: 'LAS', name: 'Harry Reid International', city: 'Las Vegas', country: 'United States' },
  { code: 'MCO', name: 'Orlando International', city: 'Orlando', country: 'United States' },
  { code: 'PHX', name: 'Phoenix Sky Harbor International', city: 'Phoenix', country: 'United States' },
  { code: 'IAH', name: 'George Bush Intercontinental', city: 'Houston', country: 'United States' },
  { code: 'EWR', name: 'Newark Liberty International', city: 'Newark', country: 'United States' },
  { code: 'IAD', name: 'Washington Dulles International', city: 'Washington DC', country: 'United States' },
  { code: 'HNL', name: 'Daniel K. Inouye International', city: 'Honolulu', country: 'United States' },
];

interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

// ---- Calendar Picker Component ----
function CalendarPicker({
  visible,
  onClose,
  onSelect,
  selectedDate,
  minDate,
  title,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (date: string) => void;
  selectedDate: string;
  minDate?: string;
  title: string;
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const monthName = new Date(viewYear, viewMonth).toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const minDateObj = minDate ? new Date(minDate + 'T00:00:00') : today;

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  };

  const formatDate = (day: number) => {
    const m = String(viewMonth + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${viewYear}-${m}-${d}`;
  };

  const isDisabled = (day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    const min = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate());
    return date < min;
  };

  const days = [];
  for (let i = 0; i < firstDayOfWeek; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const weeks = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={cs.overlay} onPress={onClose}>
        <Pressable style={cs.calendarModal} onPress={() => {}}>
          <Text style={cs.calTitle}>{title}</Text>
          <View style={cs.calNav}>
            <TouchableOpacity onPress={prevMonth} style={cs.calNavBtn} testID="cal-prev-month">
              <ChevronLeft color="#fafafa" size={20} />
            </TouchableOpacity>
            <Text style={cs.calMonthText}>{monthName}</Text>
            <TouchableOpacity onPress={nextMonth} style={cs.calNavBtn} testID="cal-next-month">
              <ChevronRight color="#fafafa" size={20} />
            </TouchableOpacity>
          </View>
          <View style={cs.calWeekRow}>
            {weeks.map((w) => (
              <Text key={w} style={cs.calWeekDay}>{w}</Text>
            ))}
          </View>
          <View style={cs.calGrid}>
            {days.map((day, i) => {
              if (day === null) return <View key={`empty-${i}`} style={cs.calDayCell} />;
              const dateStr = formatDate(day);
              const disabled = isDisabled(day);
              const selected = dateStr === selectedDate;
              return (
                <TouchableOpacity
                  key={dateStr}
                  testID={`cal-day-${dateStr}`}
                  style={[cs.calDayCell, selected && cs.calDaySelected, disabled && cs.calDayDisabled]}
                  onPress={() => { if (!disabled) { onSelect(dateStr); onClose(); } }}
                  disabled={disabled}
                  activeOpacity={0.7}
                >
                  <Text style={[cs.calDayText, selected && cs.calDayTextSelected, disabled && cs.calDayTextDisabled]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity style={cs.calCloseBtn} onPress={onClose} testID="cal-close-btn">
            <Text style={cs.calCloseBtnText}>Close</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const cs = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  calendarModal: { backgroundColor: '#18181b', borderRadius: 20, padding: 20, width: 340, maxWidth: '90%' },
  calTitle: { color: '#fafafa', fontSize: 18, fontWeight: '700', marginBottom: 16, textAlign: 'center' },
  calNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  calNavBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#27272a', alignItems: 'center', justifyContent: 'center' },
  calMonthText: { color: '#fafafa', fontSize: 16, fontWeight: '600' },
  calWeekRow: { flexDirection: 'row', marginBottom: 8 },
  calWeekDay: { flex: 1, textAlign: 'center', color: '#71717a', fontSize: 13, fontWeight: '600' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayCell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  calDayText: { color: '#fafafa', fontSize: 15, fontWeight: '500' },
  calDaySelected: { backgroundColor: '#3b82f6', borderRadius: 20 },
  calDayTextSelected: { color: '#fff', fontWeight: '700' },
  calDayDisabled: { opacity: 0.25 },
  calDayTextDisabled: { color: '#71717a' },
  calCloseBtn: { marginTop: 16, backgroundColor: '#27272a', borderRadius: 12, padding: 12, alignItems: 'center' },
  calCloseBtnText: { color: '#fafafa', fontSize: 15, fontWeight: '600' },
});

// ---- Main Search Screen ----
export default function SearchScreen() {
  const router = useRouter();
  const [fromAirport, setFromAirport] = useState<Airport | null>(null);
  const [toAirport, setToAirport] = useState<Airport | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [activeInput, setActiveInput] = useState<'from' | 'to' | null>(null);
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [includeHotels, setIncludeHotels] = useState(false);
  const [tripType, setTripType] = useState<'one_way' | 'round_trip'>('one_way');
  const [showDepartureCal, setShowDepartureCal] = useState(false);
  const [showReturnCal, setShowReturnCal] = useState(false);

  // Instant client-side airport filtering
  const fromResults = useMemo(() => {
    if (activeInput !== 'from' || fromQuery.length < 1 || fromAirport) return [];
    const q = fromQuery.toLowerCase();
    return AIRPORTS.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [fromQuery, activeInput, fromAirport]);

  const toResults = useMemo(() => {
    if (activeInput !== 'to' || toQuery.length < 1 || toAirport) return [];
    const q = toQuery.toLowerCase();
    return AIRPORTS.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [toQuery, activeInput, toAirport]);

  const selectAirport = (airport: Airport, type: 'from' | 'to') => {
    if (type === 'from') {
      setFromAirport(airport);
      setFromQuery(`${airport.city} (${airport.code})`);
    } else {
      setToAirport(airport);
      setToQuery(`${airport.city} (${airport.code})`);
    }
    setActiveInput(null);
  };

  const swapAirports = () => {
    const ta = fromAirport; const tq = fromQuery;
    setFromAirport(toAirport); setFromQuery(toQuery);
    setToAirport(ta); setToQuery(tq);
  };

  const handleSearch = () => {
    if (!fromAirport || !toAirport || !departureDate) return;
    if (tripType === 'round_trip' && !returnDate) return;
    Keyboard.dismiss();

    const params = {
      from_airport: fromAirport.code,
      to_airport: toAirport.code,
      departure_date: departureDate,
      return_date: tripType === 'round_trip' ? returnDate : undefined,
      passengers,
      cabin_class: 'economy',
      include_hotels: includeHotels,
      trip_type: tripType,
    };

    router.push({
      pathname: '/results',
      params: {
        searchParams: JSON.stringify(params),
        fromCity: fromAirport.city,
        toCity: toAirport.city,
      },
    });
  };

  const isSearchValid = fromAirport && toAirport && departureDate && (tripType === 'one_way' || returnDate);

  const formatDisplayDate = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    const dt = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderAirportItem = (item: Airport, type: 'from' | 'to') => (
    <TouchableOpacity
      key={item.code}
      testID={`airport-item-${item.code}`}
      style={styles.airportItem}
      onPress={() => selectAirport(item, type)}
      activeOpacity={0.7}
    >
      <View style={styles.airportItemLeft}>
        <Text style={styles.airportCode}>{item.code}</Text>
      </View>
      <View style={styles.airportItemRight}>
        <Text style={styles.airportCity}>{item.city}, {item.country}</Text>
        <Text style={styles.airportName} numberOfLines={1}>{item.name}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Plane color="#3b82f6" size={28} />
            </View>
            <Text style={styles.headerTitle}>Find Cheap Flights</Text>
            <Text style={styles.headerSubtitle}>AI searches across all airlines worldwide</Text>
          </View>

          {/* Trip Type Toggle */}
          <View style={styles.tripTypeRow}>
            <TouchableOpacity
              testID="one-way-btn"
              style={[styles.tripTypeBtn, tripType === 'one_way' && styles.tripTypeBtnActive]}
              onPress={() => { setTripType('one_way'); setReturnDate(''); }}
              activeOpacity={0.7}
            >
              <ArrowRight color={tripType === 'one_way' ? '#3b82f6' : '#71717a'} size={16} />
              <Text style={[styles.tripTypeText, tripType === 'one_way' && styles.tripTypeTextActive]}>One Way</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="round-trip-btn"
              style={[styles.tripTypeBtn, tripType === 'round_trip' && styles.tripTypeBtnActive]}
              onPress={() => setTripType('round_trip')}
              activeOpacity={0.7}
            >
              <RotateCcw color={tripType === 'round_trip' ? '#3b82f6' : '#71717a'} size={16} />
              <Text style={[styles.tripTypeText, tripType === 'round_trip' && styles.tripTypeTextActive]}>Round Trip</Text>
            </TouchableOpacity>
          </View>

          {/* Search Card */}
          <View style={styles.searchCard}>
            {/* From Airport */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabel}>
                <Plane color="#71717a" size={16} />
                <Text style={styles.labelText}>From</Text>
              </View>
              <TextInput
                testID="from-airport-input"
                style={styles.input}
                placeholder="City, country, or airport code"
                placeholderTextColor="#71717a"
                value={fromQuery}
                onChangeText={(text) => { setFromQuery(text); setFromAirport(null); setActiveInput('from'); }}
                onFocus={() => setActiveInput('from')}
              />
              {fromQuery.length > 0 && (
                <TouchableOpacity style={styles.clearBtn} onPress={() => { setFromQuery(''); setFromAirport(null); }}>
                  <X color="#71717a" size={16} />
                </TouchableOpacity>
              )}
            </View>
            {fromResults.length > 0 && (
              <View style={styles.airportList}>
                {fromResults.map((a) => renderAirportItem(a, 'from'))}
              </View>
            )}

            {/* Swap */}
            <TouchableOpacity testID="swap-airports-btn" style={styles.swapBtn} onPress={swapAirports} activeOpacity={0.7}>
              <ArrowRightLeft color="#3b82f6" size={20} />
            </TouchableOpacity>

            {/* To Airport */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabel}>
                <Plane color="#71717a" size={16} style={{ transform: [{ rotate: '90deg' }] }} />
                <Text style={styles.labelText}>To</Text>
              </View>
              <TextInput
                testID="to-airport-input"
                style={styles.input}
                placeholder="City, country, or airport code"
                placeholderTextColor="#71717a"
                value={toQuery}
                onChangeText={(text) => { setToQuery(text); setToAirport(null); setActiveInput('to'); }}
                onFocus={() => setActiveInput('to')}
              />
              {toQuery.length > 0 && (
                <TouchableOpacity style={styles.clearBtn} onPress={() => { setToQuery(''); setToAirport(null); }}>
                  <X color="#71717a" size={16} />
                </TouchableOpacity>
              )}
            </View>
            {toResults.length > 0 && (
              <View style={styles.airportList}>
                {toResults.map((a) => renderAirportItem(a, 'to'))}
              </View>
            )}

            {/* Dates Row */}
            <View style={styles.dateRow}>
              <View style={[styles.inputGroup, styles.dateInput]}>
                <View style={styles.inputLabel}>
                  <Calendar color="#71717a" size={16} />
                  <Text style={styles.labelText}>Depart</Text>
                </View>
                <TouchableOpacity
                  testID="departure-date-btn"
                  style={styles.datePickerBtn}
                  onPress={() => setShowDepartureCal(true)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.datePickerText, !departureDate && styles.datePickerPlaceholder]}>
                    {departureDate ? formatDisplayDate(departureDate) : 'Select date'}
                  </Text>
                  <Calendar color="#3b82f6" size={18} />
                </TouchableOpacity>
              </View>
              {tripType === 'round_trip' && (
                <View style={[styles.inputGroup, styles.dateInput]}>
                  <View style={styles.inputLabel}>
                    <Calendar color="#71717a" size={16} />
                    <Text style={styles.labelText}>Return</Text>
                  </View>
                  <TouchableOpacity
                    testID="return-date-btn"
                    style={styles.datePickerBtn}
                    onPress={() => setShowReturnCal(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.datePickerText, !returnDate && styles.datePickerPlaceholder]}>
                      {returnDate ? formatDisplayDate(returnDate) : 'Select date'}
                    </Text>
                    <Calendar color="#3b82f6" size={18} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Passengers */}
            <View style={styles.passengersRow}>
              <View style={styles.inputLabel}>
                <Users color="#71717a" size={16} />
                <Text style={styles.labelText}>Passengers</Text>
              </View>
              <View style={styles.passengerControls}>
                <TouchableOpacity testID="decrease-passengers-btn" style={styles.passengerBtn} onPress={() => setPassengers(Math.max(1, passengers - 1))} activeOpacity={0.7}>
                  <Text style={styles.passengerBtnText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.passengerCount}>{passengers}</Text>
                <TouchableOpacity testID="increase-passengers-btn" style={styles.passengerBtn} onPress={() => setPassengers(Math.min(9, passengers + 1))} activeOpacity={0.7}>
                  <Text style={styles.passengerBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Hotel Toggle */}
            <View style={styles.hotelToggle}>
              <View style={styles.hotelToggleLeft}>
                <Hotel color="#71717a" size={16} />
                <Text style={styles.labelText}>Include Hotel Search</Text>
              </View>
              <Switch
                testID="include-hotels-toggle"
                value={includeHotels}
                onValueChange={setIncludeHotels}
                trackColor={{ false: '#27272a', true: '#1d4ed8' }}
                thumbColor={includeHotels ? '#3b82f6' : '#71717a'}
              />
            </View>
          </View>

          {/* Search Button */}
          <TouchableOpacity
            testID="search-flights-btn"
            style={[styles.searchBtn, !isSearchValid && styles.searchBtnDisabled]}
            onPress={handleSearch}
            disabled={!isSearchValid}
            activeOpacity={0.8}
          >
            <Search color="#09090b" size={20} />
            <Text style={styles.searchBtnText}>Search Flights</Text>
          </TouchableOpacity>

          {/* Info */}
          <View style={styles.infoSection}>
            <Text style={styles.infoTitle}>How it works</Text>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>1</Text></View>
              <Text style={styles.infoText}>Enter your departure and arrival airports</Text>
            </View>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>2</Text></View>
              <Text style={styles.infoText}>AI scans all airlines for cheapest prices</Text>
            </View>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>3</Text></View>
              <Text style={styles.infoText}>Book directly on the airline's payment page</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Calendar Modals */}
      <CalendarPicker
        visible={showDepartureCal}
        onClose={() => setShowDepartureCal(false)}
        onSelect={(d) => {
          setDepartureDate(d);
          if (returnDate && returnDate < d) setReturnDate('');
        }}
        selectedDate={departureDate}
        title="Select Departure Date"
      />
      <CalendarPicker
        visible={showReturnCal}
        onClose={() => setShowReturnCal(false)}
        onSelect={setReturnDate}
        selectedDate={returnDate}
        minDate={departureDate || undefined}
        title="Select Return Date"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#09090b' },
  flex: { flex: 1 },
  container: { flex: 1 },
  contentContainer: { padding: 20, paddingBottom: 120 },
  header: { alignItems: 'flex-start', marginBottom: 20, marginTop: 8 },
  headerIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 30, fontWeight: '700', color: '#fafafa', marginBottom: 6 },
  headerSubtitle: { fontSize: 16, color: '#a1a1aa', fontWeight: '400' },
  tripTypeRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tripTypeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a' },
  tripTypeBtnActive: { backgroundColor: '#1e3a5f', borderColor: '#3b82f6' },
  tripTypeText: { color: '#71717a', fontSize: 15, fontWeight: '600' },
  tripTypeTextActive: { color: '#3b82f6' },
  searchCard: { backgroundColor: '#18181b', borderRadius: 16, borderWidth: 1, borderColor: '#27272a', padding: 16, marginBottom: 16 },
  inputGroup: { marginBottom: 12, position: 'relative' },
  inputLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  labelText: { color: '#a1a1aa', fontSize: 14, fontWeight: '500' },
  input: { backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', borderRadius: 12, padding: 14, color: '#fafafa', fontSize: 16 },
  clearBtn: { position: 'absolute', right: 12, bottom: 14, padding: 4 },
  airportList: { backgroundColor: '#27272a', borderRadius: 12, marginBottom: 12, marginTop: -4, overflow: 'hidden', maxHeight: 240 },
  airportItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#3f3f46' },
  airportItemLeft: { backgroundColor: '#09090b', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, marginRight: 12 },
  airportItemRight: { flex: 1 },
  airportCode: { color: '#3b82f6', fontSize: 14, fontWeight: '700' },
  airportCity: { color: '#fafafa', fontSize: 15, fontWeight: '600' },
  airportName: { color: '#71717a', fontSize: 13 },
  swapBtn: { alignSelf: 'center', backgroundColor: '#09090b', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#27272a' },
  dateRow: { flexDirection: 'row', gap: 12 },
  dateInput: { flex: 1 },
  datePickerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', borderRadius: 12, padding: 14 },
  datePickerText: { color: '#fafafa', fontSize: 16, fontWeight: '500' },
  datePickerPlaceholder: { color: '#71717a' },
  passengersRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingTop: 4 },
  passengerControls: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  passengerBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', alignItems: 'center', justifyContent: 'center' },
  passengerBtnText: { color: '#fafafa', fontSize: 20, fontWeight: '600' },
  passengerCount: { color: '#fafafa', fontSize: 18, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  hotelToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 },
  hotelToggleLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  searchBtn: { backgroundColor: '#fafafa', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 32 },
  searchBtnDisabled: { opacity: 0.4 },
  searchBtnText: { color: '#09090b', fontSize: 17, fontWeight: '700' },
  infoSection: { gap: 16 },
  infoTitle: { color: '#fafafa', fontSize: 18, fontWeight: '700', marginBottom: 4 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#1d4ed8', alignItems: 'center', justifyContent: 'center' },
  infoBadgeText: { color: '#fafafa', fontSize: 13, fontWeight: '700' },
  infoText: { color: '#a1a1aa', fontSize: 15, flex: 1 },
});
