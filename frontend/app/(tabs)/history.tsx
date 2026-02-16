import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Clock, Plane, Trash2, ArrowRight } from 'lucide-react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface SearchItem {
  id: string;
  from_airport: string;
  to_airport: string;
  departure_date: string;
  return_date?: string;
  passengers: number;
  created_at: string;
}

export default function HistoryScreen() {
  const [searches, setSearches] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/searches`);
      const data = await res.json();
      setSearches(data);
    } catch (e) {
      console.error('Fetch history error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [fetchHistory])
  );

  const clearHistory = async () => {
    try {
      await fetch(`${API_URL}/api/searches`, { method: 'DELETE' });
      setSearches([]);
    } catch (e) {
      console.error('Clear history error:', e);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const renderItem = ({ item }: { item: SearchItem }) => (
    <View testID={`history-item-${item.id}`} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.routeRow}>
          <Text style={styles.airportCode}>{item.from_airport}</Text>
          <ArrowRight color="#3b82f6" size={16} />
          <Text style={styles.airportCode}>{item.to_airport}</Text>
        </View>
        <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>
      </View>
      <View style={styles.cardDetails}>
        <Text style={styles.detailText}>
          {item.departure_date}{item.return_date ? ` → ${item.return_date}` : ' (One-way)'}
        </Text>
        <Text style={styles.detailText}>{item.passengers} passenger{item.passengers > 1 ? 's' : ''}</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Search History</Text>
            <Text style={styles.headerSubtitle}>{searches.length} recent searches</Text>
          </View>
          {searches.length > 0 && (
            <TouchableOpacity
              testID="clear-history-btn"
              style={styles.clearBtn}
              onPress={clearHistory}
              activeOpacity={0.7}
            >
              <Trash2 color="#ef4444" size={18} />
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {searches.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Clock color="#71717a" size={48} />
            </View>
            <Text style={styles.emptyTitle}>No searches yet</Text>
            <Text style={styles.emptyText}>Your flight searches will appear here</Text>
          </View>
        ) : (
          <FlatList
            data={searches}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#3b82f6"
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fafafa',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#71717a',
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  clearText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: '#18181b',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  airportCode: {
    color: '#fafafa',
    fontSize: 18,
    fontWeight: '700',
  },
  dateText: {
    color: '#71717a',
    fontSize: 12,
  },
  cardDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  detailText: {
    color: '#a1a1aa',
    fontSize: 13,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 100,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fafafa',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptyText: {
    color: '#71717a',
    fontSize: 15,
  },
});
