import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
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
  Globe,
} from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Airport {
  code: string;
  icao?: string;
  name: string;
  city: string;
  country: string;
  region?: string;
}

// ---- Calendar Picker ----
function CalendarPicker({
  visible, onClose, onSelect, selectedDate, minDate, title,
}: {
  visible: boolean; onClose: () => void; onSelect: (date: string) => void;
  selectedDate: string; minDate?: string; title: string;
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

  const days: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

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
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map((w) => (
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
                  key={dateStr} testID={`cal-day-${dateStr}`}
                  style={[cs.calDayCell, selected && cs.calDaySelected, disabled && cs.calDayDisabled]}
                  onPress={() => { if (!disabled) { onSelect(dateStr); onClose(); } }}
                  disabled={disabled} activeOpacity={0.7}
                >
                  <Text style={[cs.calDayText, selected && cs.calDayTextSelected, disabled && cs.calDayTextDisabled]}>{day}</Text>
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

// ---- Main ----
export default function SearchScreen() {
  const router = useRouter();
  const [airports, setAirports] = useState<Airport[]>([]);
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

  // Load full airport database from API
  useEffect(() => {
    fetch(`${API_URL}/api/airports`)
      .then((r) => r.json())
      .then((data) => setAirports(data))
      .catch(() => {});
  }, []);

  // Instant client-side filtering
  const fromResults = useMemo(() => {
    if (activeInput !== 'from' || fromQuery.length < 1 || fromAirport) return [];
    const q = fromQuery.toLowerCase();
    return airports.filter((a) =>
      a.code.toLowerCase().includes(q) ||
      (a.icao || '').toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [fromQuery, activeInput, fromAirport, airports]);

  const toResults = useMemo(() => {
    if (activeInput !== 'to' || toQuery.length < 1 || toAirport) return [];
    const q = toQuery.toLowerCase();
    return airports.filter((a) =>
      a.code.toLowerCase().includes(q) ||
      (a.icao || '').toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [toQuery, activeInput, toAirport, airports]);

  const selectAirport = (airport: Airport, type: 'from' | 'to') => {
    if (type === 'from') {
      setFromAirport(airport); setFromQuery(`${airport.city} (${airport.code})`);
    } else {
      setToAirport(airport); setToQuery(`${airport.city} (${airport.code})`);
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
    router.push({
      pathname: '/results',
      params: {
        searchParams: JSON.stringify({
          from_airport: fromAirport.code,
          to_airport: toAirport.code,
          departure_date: departureDate,
          return_date: tripType === 'round_trip' ? returnDate : undefined,
          passengers,
          cabin_class: 'economy',
          include_hotels: includeHotels,
          trip_type: tripType,
        }),
        fromCity: fromAirport.city,
        toCity: toAirport.city,
        fromCountry: fromAirport.country,
        toCountry: toAirport.country,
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
      key={`${type}-${item.code}`} testID={`airport-item-${item.code}`}
      style={styles.airportItem} onPress={() => selectAirport(item, type)} activeOpacity={0.7}
    >
      <View style={styles.airportItemLeft}>
        <Text style={styles.airportCode}>{item.code}</Text>
        {item.icao && <Text style={styles.airportIcao}>{item.icao}</Text>}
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
            <View style={styles.headerRow}>
              <View style={styles.headerIcon}>
                <Plane color="#3b82f6" size={24} />
              </View>
              <View style={styles.headerBadge}>
                <Globe color="#22c55e" size={12} />
                <Text style={styles.headerBadgeText}>{airports.length}+ airports</Text>
              </View>
            </View>
            <Text style={styles.headerTitle}>Find Cheap Flights</Text>
            <Text style={styles.headerSubtitle}>Deep search across all airlines & booking sites</Text>
          </View>

          {/* Trip Type */}
          <View style={styles.tripTypeRow}>
            <TouchableOpacity testID="one-way-btn" style={[styles.tripTypeBtn, tripType === 'one_way' && styles.tripTypeBtnActive]}
              onPress={() => { setTripType('one_way'); setReturnDate(''); }} activeOpacity={0.7}>
              <ArrowRight color={tripType === 'one_way' ? '#3b82f6' : '#71717a'} size={16} />
              <Text style={[styles.tripTypeText, tripType === 'one_way' && styles.tripTypeTextActive]}>One Way</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="round-trip-btn" style={[styles.tripTypeBtn, tripType === 'round_trip' && styles.tripTypeBtnActive]}
              onPress={() => setTripType('round_trip')} activeOpacity={0.7}>
              <RotateCcw color={tripType === 'round_trip' ? '#3b82f6' : '#71717a'} size={16} />
              <Text style={[styles.tripTypeText, tripType === 'round_trip' && styles.tripTypeTextActive]}>Round Trip</Text>
            </TouchableOpacity>
          </View>

          {/* Search Card */}
          <View style={styles.searchCard}>
            {/* From */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabel}>
                <Plane color="#71717a" size={16} />
                <Text style={styles.labelText}>From</Text>
              </View>
              <TextInput testID="from-airport-input" style={styles.input}
                placeholder="City, country, IATA or ICAO code" placeholderTextColor="#52525b"
                value={fromQuery}
                onChangeText={(t) => { setFromQuery(t); setFromAirport(null); setActiveInput('from'); }}
                onFocus={() => setActiveInput('from')}
              />
              {fromQuery.length > 0 && (
                <TouchableOpacity style={styles.clearBtn} onPress={() => { setFromQuery(''); setFromAirport(null); }}>
                  <X color="#71717a" size={16} />
                </TouchableOpacity>
              )}
            </View>
            {fromResults.length > 0 && (
              <ScrollView style={styles.airportList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {fromResults.map((a) => renderAirportItem(a, 'from'))}
              </ScrollView>
            )}

            <TouchableOpacity testID="swap-airports-btn" style={styles.swapBtn} onPress={swapAirports} activeOpacity={0.7}>
              <ArrowRightLeft color="#3b82f6" size={20} />
            </TouchableOpacity>

            {/* To */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabel}>
                <Plane color="#71717a" size={16} style={{ transform: [{ rotate: '90deg' }] }} />
                <Text style={styles.labelText}>To</Text>
              </View>
              <TextInput testID="to-airport-input" style={styles.input}
                placeholder="City, country, IATA or ICAO code" placeholderTextColor="#52525b"
                value={toQuery}
                onChangeText={(t) => { setToQuery(t); setToAirport(null); setActiveInput('to'); }}
                onFocus={() => setActiveInput('to')}
              />
              {toQuery.length > 0 && (
                <TouchableOpacity style={styles.clearBtn} onPress={() => { setToQuery(''); setToAirport(null); }}>
                  <X color="#71717a" size={16} />
                </TouchableOpacity>
              )}
            </View>
            {toResults.length > 0 && (
              <ScrollView style={styles.airportList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {toResults.map((a) => renderAirportItem(a, 'to'))}
              </ScrollView>
            )}

            {/* Dates */}
            <View style={styles.dateRow}>
              <View style={[styles.inputGroup, styles.dateInput]}>
                <View style={styles.inputLabel}>
                  <Calendar color="#71717a" size={16} />
                  <Text style={styles.labelText}>Depart</Text>
                </View>
                <TouchableOpacity testID="departure-date-btn" style={styles.datePickerBtn}
                  onPress={() => setShowDepartureCal(true)} activeOpacity={0.7}>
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
                  <TouchableOpacity testID="return-date-btn" style={styles.datePickerBtn}
                    onPress={() => setShowReturnCal(true)} activeOpacity={0.7}>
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
                <TouchableOpacity testID="decrease-passengers-btn" style={styles.passengerBtn}
                  onPress={() => setPassengers(Math.max(1, passengers - 1))} activeOpacity={0.7}>
                  <Text style={styles.passengerBtnText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.passengerCount}>{passengers}</Text>
                <TouchableOpacity testID="increase-passengers-btn" style={styles.passengerBtn}
                  onPress={() => setPassengers(Math.min(9, passengers + 1))} activeOpacity={0.7}>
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
              <Switch testID="include-hotels-toggle" value={includeHotels} onValueChange={setIncludeHotels}
                trackColor={{ false: '#27272a', true: '#1d4ed8' }} thumbColor={includeHotels ? '#3b82f6' : '#71717a'} />
            </View>
          </View>

          {/* Search Button */}
          <TouchableOpacity testID="search-flights-btn"
            style={[styles.searchBtn, !isSearchValid && styles.searchBtnDisabled]}
            onPress={handleSearch} disabled={!isSearchValid} activeOpacity={0.8}>
            <Search color="#09090b" size={20} />
            <Text style={styles.searchBtnText}>Search Flights</Text>
          </TouchableOpacity>

          {/* Info */}
          <View style={styles.infoSection}>
            <Text style={styles.infoTitle}>How it works</Text>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>1</Text></View>
              <Text style={styles.infoText}>Search any airport worldwide (IATA/ICAO codes supported)</Text>
            </View>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>2</Text></View>
              <Text style={styles.infoText}>AI deep-searches all airlines & regional booking sites</Text>
            </View>
            <View style={styles.infoItem}>
              <View style={styles.infoBadge}><Text style={styles.infoBadgeText}>3</Text></View>
              <Text style={styles.infoText}>Book directly on the airline's page — flight pre-selected</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <CalendarPicker visible={showDepartureCal} onClose={() => setShowDepartureCal(false)}
        onSelect={(d) => { setDepartureDate(d); if (returnDate && returnDate < d) setReturnDate(''); }}
        selectedDate={departureDate} title="Select Departure Date" />
      <CalendarPicker visible={showReturnCal} onClose={() => setShowReturnCal(false)}
        onSelect={setReturnDate} selectedDate={returnDate} minDate={departureDate || undefined}
        title="Select Return Date" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#09090b' },
  flex: { flex: 1 },
  container: { flex: 1 },
  contentContainer: { padding: 20, paddingBottom: 120 },
  header: { marginBottom: 20, marginTop: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  headerIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center' },
  headerBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#14532d', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  headerBadgeText: { color: '#4ade80', fontSize: 12, fontWeight: '600' },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#fafafa', marginBottom: 4 },
  headerSubtitle: { fontSize: 15, color: '#a1a1aa' },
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
  airportList: { backgroundColor: '#27272a', borderRadius: 12, marginBottom: 12, marginTop: -4, maxHeight: 220 },
  airportItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#3f3f46' },
  airportItemLeft: { backgroundColor: '#09090b', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginRight: 12, alignItems: 'center' },
  airportItemRight: { flex: 1 },
  airportCode: { color: '#3b82f6', fontSize: 15, fontWeight: '700' },
  airportIcao: { color: '#52525b', fontSize: 10, fontWeight: '500', marginTop: 1 },
  airportCity: { color: '#fafafa', fontSize: 15, fontWeight: '600' },
  airportName: { color: '#71717a', fontSize: 13 },
  swapBtn: { alignSelf: 'center', backgroundColor: '#09090b', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#27272a' },
  dateRow: { flexDirection: 'row', gap: 12 },
  dateInput: { flex: 1 },
  datePickerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#09090b', borderWidth: 1, borderColor: '#27272a', borderRadius: 12, padding: 14 },
  datePickerText: { color: '#fafafa', fontSize: 16, fontWeight: '500' },
  datePickerPlaceholder: { color: '#52525b' },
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
