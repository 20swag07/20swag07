import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Plane, ArrowRightLeft, Calendar, Users, Hotel, Search, ChevronDown, X } from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

export default function SearchScreen() {
  const router = useRouter();
  const [fromAirport, setFromAirport] = useState<Airport | null>(null);
  const [toAirport, setToAirport] = useState<Airport | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [fromResults, setFromResults] = useState<Airport[]>([]);
  const [toResults, setToResults] = useState<Airport[]>([]);
  const [activeInput, setActiveInput] = useState<'from' | 'to' | null>(null);
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [includeHotels, setIncludeHotels] = useState(false);
  const [loading, setLoading] = useState(false);

  const searchAirports = useCallback(async (query: string, type: 'from' | 'to') => {
    if (query.length < 2) {
      type === 'from' ? setFromResults([]) : setToResults([]);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/airports/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      type === 'from' ? setFromResults(data) : setToResults(data);
    } catch (e) {
      console.error('Airport search error:', e);
    }
  }, []);

  const selectAirport = (airport: Airport, type: 'from' | 'to') => {
    if (type === 'from') {
      setFromAirport(airport);
      setFromQuery(`${airport.city} (${airport.code})`);
      setFromResults([]);
    } else {
      setToAirport(airport);
      setToQuery(`${airport.city} (${airport.code})`);
      setToResults([]);
    }
    setActiveInput(null);
  };

  const swapAirports = () => {
    const tempAirport = fromAirport;
    const tempQuery = fromQuery;
    setFromAirport(toAirport);
    setFromQuery(toQuery);
    setToAirport(tempAirport);
    setToQuery(tempQuery);
  };

  const handleSearch = async () => {
    if (!fromAirport || !toAirport || !departureDate) return;
    Keyboard.dismiss();
    setLoading(true);

    try {
      const params = {
        from_airport: fromAirport.code,
        to_airport: toAirport.code,
        departure_date: departureDate,
        return_date: returnDate || undefined,
        passengers,
        cabin_class: 'economy',
        include_hotels: includeHotels,
      };

      router.push({
        pathname: '/results',
        params: {
          searchParams: JSON.stringify(params),
          fromCity: fromAirport.city,
          toCity: toAirport.city,
        },
      });
    } finally {
      setLoading(false);
    }
  };

  const isSearchValid = fromAirport && toAirport && departureDate;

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
        <Text style={styles.airportCity}>{item.city}</Text>
        <Text style={styles.airportName} numberOfLines={1}>{item.name}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            style={styles.container}
            contentContainerStyle={styles.contentContainer}
            keyboardShouldPersistTaps="handled"
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerIcon}>
                <Plane color="#3b82f6" size={28} />
              </View>
              <Text style={styles.headerTitle}>Find Cheap Flights</Text>
              <Text style={styles.headerSubtitle}>
                AI searches across all airlines worldwide
              </Text>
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
                  placeholder="City or airport"
                  placeholderTextColor="#71717a"
                  value={fromQuery}
                  onChangeText={(text) => {
                    setFromQuery(text);
                    setFromAirport(null);
                    setActiveInput('from');
                    searchAirports(text, 'from');
                  }}
                  onFocus={() => setActiveInput('from')}
                />
                {fromQuery.length > 0 && (
                  <TouchableOpacity
                    style={styles.clearBtn}
                    onPress={() => {
                      setFromQuery('');
                      setFromAirport(null);
                      setFromResults([]);
                    }}
                  >
                    <X color="#71717a" size={16} />
                  </TouchableOpacity>
                )}
              </View>
              {activeInput === 'from' && fromResults.length > 0 && (
                <View style={styles.airportList}>
                  {fromResults.map((a) => renderAirportItem(a, 'from'))}
                </View>
              )}

              {/* Swap Button */}
              <TouchableOpacity
                testID="swap-airports-btn"
                style={styles.swapBtn}
                onPress={swapAirports}
                activeOpacity={0.7}
              >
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
                  placeholder="City or airport"
                  placeholderTextColor="#71717a"
                  value={toQuery}
                  onChangeText={(text) => {
                    setToQuery(text);
                    setToAirport(null);
                    setActiveInput('to');
                    searchAirports(text, 'to');
                  }}
                  onFocus={() => setActiveInput('to')}
                />
                {toQuery.length > 0 && (
                  <TouchableOpacity
                    style={styles.clearBtn}
                    onPress={() => {
                      setToQuery('');
                      setToAirport(null);
                      setToResults([]);
                    }}
                  >
                    <X color="#71717a" size={16} />
                  </TouchableOpacity>
                )}
              </View>
              {activeInput === 'to' && toResults.length > 0 && (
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
                  <TextInput
                    testID="departure-date-input"
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#71717a"
                    value={departureDate}
                    onChangeText={setDepartureDate}
                  />
                </View>
                <View style={[styles.inputGroup, styles.dateInput]}>
                  <View style={styles.inputLabel}>
                    <Calendar color="#71717a" size={16} />
                    <Text style={styles.labelText}>Return</Text>
                  </View>
                  <TextInput
                    testID="return-date-input"
                    style={styles.input}
                    placeholder="Optional"
                    placeholderTextColor="#71717a"
                    value={returnDate}
                    onChangeText={setReturnDate}
                  />
                </View>
              </View>

              {/* Passengers */}
              <View style={styles.passengersRow}>
                <View style={styles.inputLabel}>
                  <Users color="#71717a" size={16} />
                  <Text style={styles.labelText}>Passengers</Text>
                </View>
                <View style={styles.passengerControls}>
                  <TouchableOpacity
                    testID="decrease-passengers-btn"
                    style={styles.passengerBtn}
                    onPress={() => setPassengers(Math.max(1, passengers - 1))}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.passengerBtnText}>-</Text>
                  </TouchableOpacity>
                  <Text style={styles.passengerCount}>{passengers}</Text>
                  <TouchableOpacity
                    testID="increase-passengers-btn"
                    style={styles.passengerBtn}
                    onPress={() => setPassengers(Math.min(9, passengers + 1))}
                    activeOpacity={0.7}
                  >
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
              disabled={!isSearchValid || loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#09090b" />
              ) : (
                <>
                  <Search color="#09090b" size={20} />
                  <Text style={styles.searchBtnText}>Search Flights</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Info */}
            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>How it works</Text>
              <View style={styles.infoItem}>
                <View style={styles.infoBadge}>
                  <Text style={styles.infoBadgeText}>1</Text>
                </View>
                <Text style={styles.infoText}>Enter your departure and arrival airports</Text>
              </View>
              <View style={styles.infoItem}>
                <View style={styles.infoBadge}>
                  <Text style={styles.infoBadgeText}>2</Text>
                </View>
                <Text style={styles.infoText}>AI scans all airlines for cheapest prices</Text>
              </View>
              <View style={styles.infoItem}>
                <View style={styles.infoBadge}>
                  <Text style={styles.infoBadgeText}>3</Text>
                </View>
                <Text style={styles.infoText}>Book directly on the airline's payment page</Text>
              </View>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 120,
  },
  header: {
    alignItems: 'flex-start',
    marginBottom: 24,
    marginTop: 8,
  },
  headerIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '700',
    color: '#fafafa',
    marginBottom: 6,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#a1a1aa',
    fontWeight: '400',
  },
  searchCard: {
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 12,
    position: 'relative',
  },
  inputLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  labelText: {
    color: '#a1a1aa',
    fontSize: 14,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#09090b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 12,
    padding: 14,
    color: '#fafafa',
    fontSize: 16,
  },
  clearBtn: {
    position: 'absolute',
    right: 12,
    bottom: 14,
    padding: 4,
  },
  airportList: {
    backgroundColor: '#27272a',
    borderRadius: 12,
    marginBottom: 12,
    marginTop: -4,
    overflow: 'hidden',
  },
  airportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#3f3f46',
  },
  airportItemLeft: {
    backgroundColor: '#09090b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 12,
  },
  airportItemRight: {
    flex: 1,
  },
  airportCode: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '700',
  },
  airportCity: {
    color: '#fafafa',
    fontSize: 15,
    fontWeight: '600',
  },
  airportName: {
    color: '#71717a',
    fontSize: 13,
  },
  swapBtn: {
    alignSelf: 'center',
    backgroundColor: '#09090b',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateInput: {
    flex: 1,
  },
  passengersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingTop: 4,
  },
  passengerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  passengerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#09090b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  passengerBtnText: {
    color: '#fafafa',
    fontSize: 20,
    fontWeight: '600',
  },
  passengerCount: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '700',
    minWidth: 24,
    textAlign: 'center',
  },
  hotelToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  hotelToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchBtn: {
    backgroundColor: '#fafafa',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
  },
  searchBtnDisabled: {
    opacity: 0.4,
  },
  searchBtnText: {
    color: '#09090b',
    fontSize: 17,
    fontWeight: '700',
  },
  infoSection: {
    gap: 16,
  },
  infoTitle: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1d4ed8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBadgeText: {
    color: '#fafafa',
    fontSize: 13,
    fontWeight: '700',
  },
  infoText: {
    color: '#a1a1aa',
    fontSize: 15,
    flex: 1,
  },
});
