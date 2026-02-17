import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Heart, Plane, Hotel, Trash2, ExternalLink, Star, MapPin } from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface SavedTicket {
  id: string;
  ticket_type: string;
  data: any;
  saved_at: string;
}

export default function SavedScreen() {
  const [tickets, setTickets] = useState<SavedTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchSaved = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/saved`);
      const data = await res.json();
      setTickets(data);
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { fetchSaved(); }, [fetchSaved]));

  const removeTicket = async (id: string) => {
    try {
      await fetch(`${API_URL}/api/saved/${id}`, { method: 'DELETE' });
      setTickets((prev) => prev.filter((t) => t.id !== id));
    } catch {}
  };

  const clearAll = async () => {
    try {
      await fetch(`${API_URL}/api/saved`, { method: 'DELETE' });
      setTickets([]);
    } catch {}
  };

  const openUrl = (url: string) => Linking.openURL(url).catch(() => {});

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return d; }
  };

  const renderFlightTicket = (item: SavedTicket) => {
    const f = item.data;
    return (
      <View testID={`saved-flight-${item.id}`} style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.typeBadge}><Plane color="#3b82f6" size={14} /><Text style={styles.typeBadgeText}>Flight</Text></View>
          <Text style={styles.savedDate}>{formatDate(item.saved_at)}</Text>
        </View>
        <View style={styles.flightRow}>
          <View>
            <Text style={styles.airlineName}>{f.airline}</Text>
            <Text style={styles.flightNum}>{f.flight_number}</Text>
          </View>
          <Text style={styles.priceText}>${f.price}</Text>
        </View>
        <View style={styles.routeRow}>
          <Text style={styles.routeAirport}>{f.departure_airport}</Text>
          <Text style={styles.routeTime}>{f.departure_time}</Text>
          <Text style={styles.routeArrow}>→</Text>
          <Text style={styles.routeTime}>{f.arrival_time}</Text>
          <Text style={styles.routeAirport}>{f.arrival_airport}</Text>
        </View>
        <Text style={styles.metaLine}>{f.duration} · {f.stops === 0 ? 'Direct' : `${f.stops} stop(s)`} · {f.baggage}</Text>
        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.removeBtn} onPress={() => removeTicket(item.id)} testID={`remove-${item.id}`}>
            <Trash2 color="#ef4444" size={16} />
            <Text style={styles.removeBtnText}>Remove</Text>
          </TouchableOpacity>
          {(f.booking_url || f.booking_links?.skyscanner) && (
            <TouchableOpacity style={styles.bookBtnSmall} onPress={() => openUrl(f.booking_url || f.booking_links?.skyscanner)} testID={`book-saved-${item.id}`}>
              <Text style={styles.bookBtnSmallText}>Book</Text>
              <ExternalLink color="#09090b" size={14} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderHotelTicket = (item: SavedTicket) => {
    const h = item.data;
    return (
      <View testID={`saved-hotel-${item.id}`} style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.typeBadge, { backgroundColor: '#422006' }]}><Hotel color="#f59e0b" size={14} /><Text style={[styles.typeBadgeText, { color: '#fbbf24' }]}>Hotel</Text></View>
          <Text style={styles.savedDate}>{formatDate(item.saved_at)}</Text>
        </View>
        <View style={styles.flightRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.airlineName}>{h.name}</Text>
            <View style={styles.starsRow}>
              {Array.from({ length: Math.min(h.stars || 0, 5) }).map((_, i) => <Star key={i} color="#f59e0b" size={12} fill="#f59e0b" />)}
              <Text style={styles.ratingSmall}>{h.rating}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.priceText}>${h.price_per_night}/nt</Text>
            <Text style={styles.totalSmall}>Total: ${h.total_price}</Text>
          </View>
        </View>
        {h.address && <View style={styles.locationRow}><MapPin color="#71717a" size={12} /><Text style={styles.locationSmall} numberOfLines={1}>{h.address}</Text></View>}
        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.removeBtn} onPress={() => removeTicket(item.id)} testID={`remove-hotel-${item.id}`}>
            <Trash2 color="#ef4444" size={16} />
            <Text style={styles.removeBtnText}>Remove</Text>
          </TouchableOpacity>
          {(h.booking_url || h.booking_links?.booking_com) && (
            <TouchableOpacity style={styles.bookBtnSmall} onPress={() => openUrl(h.booking_url || h.booking_links?.booking_com)} testID={`book-saved-hotel-${item.id}`}>
              <Text style={styles.bookBtnSmallText}>Book</Text>
              <ExternalLink color="#09090b" size={14} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderItem = ({ item }: { item: SavedTicket }) =>
    item.ticket_type === 'flight' ? renderFlightTicket(item) : renderHotelTicket(item);

  if (loading) return <SafeAreaView style={styles.safeArea}><View style={styles.center}><ActivityIndicator size="large" color="#3b82f6" /></View></SafeAreaView>;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Saved Tickets</Text>
          <Text style={styles.headerSub}>{tickets.length} saved</Text>
        </View>
        {tickets.length > 0 && (
          <TouchableOpacity testID="clear-saved-btn" style={styles.clearBtn} onPress={clearAll}>
            <Trash2 color="#ef4444" size={18} /><Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>
      {tickets.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><Heart color="#71717a" size={48} /></View>
          <Text style={styles.emptyTitle}>No saved tickets</Text>
          <Text style={styles.emptyText}>Tap the heart icon on any flight or hotel to save it here</Text>
        </View>
      ) : (
        <FlatList data={tickets} keyExtractor={(item) => item.id} renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSaved(); }} tintColor="#3b82f6" />} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#09090b' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#fafafa' },
  headerSub: { fontSize: 14, color: '#71717a', marginTop: 2 },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a' },
  clearText: { color: '#ef4444', fontSize: 14, fontWeight: '600' },
  list: { paddingHorizontal: 20, paddingBottom: 100 },
  card: { backgroundColor: '#18181b', borderRadius: 14, borderWidth: 1, borderColor: '#27272a', padding: 16, marginBottom: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#172554', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeBadgeText: { color: '#60a5fa', fontSize: 12, fontWeight: '600' },
  savedDate: { color: '#52525b', fontSize: 11 },
  flightRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  airlineName: { color: '#fafafa', fontSize: 16, fontWeight: '700' },
  flightNum: { color: '#71717a', fontSize: 13 },
  priceText: { color: '#fafafa', fontSize: 22, fontWeight: '700' },
  totalSmall: { color: '#71717a', fontSize: 12 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  routeAirport: { color: '#3b82f6', fontSize: 15, fontWeight: '700' },
  routeTime: { color: '#a1a1aa', fontSize: 14 },
  routeArrow: { color: '#3f3f46', fontSize: 16 },
  metaLine: { color: '#71717a', fontSize: 13, marginBottom: 12 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  ratingSmall: { color: '#f59e0b', fontSize: 13, fontWeight: '600', marginLeft: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 12 },
  locationSmall: { color: '#71717a', fontSize: 13, flex: 1 },
  cardActions: { flexDirection: 'row', gap: 10 },
  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#27272a' },
  removeBtnText: { color: '#ef4444', fontSize: 13, fontWeight: '600' },
  bookBtnSmall: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#fafafa' },
  bookBtnSmallText: { color: '#09090b', fontSize: 14, fontWeight: '700' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 100 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { color: '#fafafa', fontSize: 20, fontWeight: '700', marginBottom: 4 },
  emptyText: { color: '#71717a', fontSize: 15, textAlign: 'center', paddingHorizontal: 40 },
});
