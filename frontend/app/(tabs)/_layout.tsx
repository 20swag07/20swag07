import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Search, Clock, Heart } from 'lucide-react-native';

function SearchIcon({ color, size }: { color: string; size: number }) {
  return <Search color={color} size={size} />;
}

function ClockIcon({ color, size }: { color: string; size: number }) {
  return <Clock color={color} size={size} />;
}

function HeartIcon({ color, size }: { color: string; size: number }) {
  return <Heart color={color} size={size} />;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: '#3b82f6',
        tabBarInactiveTintColor: '#71717a',
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Search', tabBarIcon: SearchIcon }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarIcon: HeartIcon }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: ClockIcon }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#09090b',
    borderTopColor: '#27272a',
    borderTopWidth: 1,
    height: 80,
    paddingBottom: 20,
    paddingTop: 8,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
