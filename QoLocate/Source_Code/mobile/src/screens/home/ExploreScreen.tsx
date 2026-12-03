import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Modal,
  Pressable,
} from 'react-native';
import {Text} from 'react-native-paper';
import {WebView} from 'react-native-webview';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useCityStore, useAuthStore} from '../../store';
import {QOL_DOMAINS} from '../../constants';
import {useScoreRangesStore} from '../../store/scoreRangesStore';
import {CityWithQoL, QoLDomain, HomeStackParamList} from '../../types';
import {cityService} from '../../services/cityService';
import {colors, spacing, borderRadius, typography, shadows} from '../../theme';
import {metroManilaGeoJSON} from '../../data/metroManilaGeoJSON';
import {getScoreColor as getScoreColorUtil, getScoreLabel} from '../../utils/scoreInterpretation';

const {width, height} = Dimensions.get('window');

type NavigationProp = NativeStackNavigationProp<HomeStackParamList>;

const ExploreScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const webViewRef = useRef<WebView<object>>(null);
  const [selectedDomain, setSelectedDomain] = useState<QoLDomain | 'overall'>('overall');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityWithQoL | null>(null);
  const [mapReady, setMapReady] = useState(false);
  // Measured height of the bottom city card, so the legend/GPS button can
  // sit a fixed gap above its *actual* height instead of a hardcoded guess
  // (the card's height varies with content — e.g. long city/region names
  // wrapping to a second line — so a fixed offset drifts into overlap).
  const [cardHeight, setCardHeight] = useState(0);

  const {citiesWithQoL, setCitiesWithQoL, setLoading, setError} = useCityStore();
  const {matchedCityName} = useAuthStore();
  const getRangesForDomain = useScoreRangesStore(s => s.getRangesForDomain);
  const legendRanges = getRangesForDomain();

  // Load cities if navigated directly to Explore without visiting Home first
  useEffect(() => {
    if (citiesWithQoL.length === 0) {
      setLoading(true);
      cityService
        .getCitiesWithQoL()
        .then(cities => setCitiesWithQoL(cities))
        .catch(err => setError(err.message))
        .finally(() => setLoading(false));
    }
  }, []);


  const getScoreColor = getScoreColorUtil;

  const getCityScore = (city: CityWithQoL): number => {
    if (selectedDomain === 'overall') {
      return city.qolIndex.overallScore;
    }
    const domainMap: Record<QoLDomain, keyof typeof city.qolIndex> = {
      housing: 'housingScore',
      income: 'incomeScore',
      health: 'healthScore',
      urban_development: 'urbanDevScore',
      education: 'educationScore',
      environment: 'environmentScore',
      cost_of_living: 'costLivingScore',
    };
    return city.qolIndex[domainMap[selectedDomain]] as number;
  };

  const generateMapHTML = () => {
    const markers = citiesWithQoL.map(city => {
      const score = getCityScore(city);
      const color = getScoreColor(score);
      return {
        id: city.id,
        name: city.name,
        lat: city.latitude,
        lng: city.longitude,
        score: score.toFixed(1),
        color: color,
        population: ((city.population || 0) / 1000).toFixed(0),
        region: city.region.replace('National Capital Region', 'NCR'),
      };
    });

    const geoData = JSON.stringify(metroManilaGeoJSON);

    return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100%; }
    .score-marker {
      border-radius: 50%;
      background: white;
      border: 2.5px solid #ccc;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 1px 4px rgba(0,0,0,0.25);
      font-weight: 700;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      pointer-events: none;
    }
    .score-marker.matched {
      border: 3px solid #161925;
      box-shadow: 0 0 0 3px #C5EFCB, 0 2px 8px rgba(0,0,0,0.3);
      z-index: 1000 !important;
    }
    .match-label {
      position: absolute;
      top: -18px;
      left: 50%;
      transform: translateX(-50%);
      background: #161925;
      color: white;
      font-size: 8px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      white-space: nowrap;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    /* Attribution stays (CARTO/OSM terms) but collapses to an "i" chip that
       expands on tap, so it doesn't sit across the bottom of the map. */
    .leaflet-control-attribution {
      font-size: 0;
      line-height: 18px;
      height: 18px;
      min-width: 18px;
      border-radius: 9px;
      background: rgba(255,255,255,0.85);
      box-shadow: 0 1px 3px rgba(0,0,0,0.15);
      text-align: center;
      overflow: hidden;
      cursor: pointer;
    }
    .leaflet-control-attribution::before {
      content: 'i';
      font: italic 700 11px/18px -apple-system, BlinkMacSystemFont, serif;
      color: #666;
    }
    .leaflet-control-attribution.expanded {
      font-size: 9px;
      padding: 0 8px;
      text-align: left;
    }
    .leaflet-control-attribution.expanded::before { content: none; }
    .leaflet-control-attribution a { color: #666; }
    .leaflet-popup-content-wrapper {
      border-radius: 16px;
      padding: 0;
      overflow: hidden;
    }
    .leaflet-popup-content {
      margin: 0;
      min-width: 180px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const markersData = ${JSON.stringify(markers)};
    const matchedCity = ${JSON.stringify(matchedCityName)};
    const geoData = ${geoData};

    const map = L.map('map', {
      zoomControl: false,
      // Default control disabled here only so we can add a custom-positioned
      // one below (bottomleft, no "Leaflet" prefix) — CARTO's free-tier terms
      // require attribution to stay visible somewhere, just not this control.
      attributionControl: false
    }).setView([14.5995, 121.0], 11);

    // CARTO_API_KEY: free tier, public/client-embeddable by design (unlike
    // GOOGLE_PLACES_API_KEY, which stays server-side) — required as of
    // Aug 2026, unauthenticated tile requests now get watermarked.
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2tnf_1_f85d03681e415c7edd0d4b2f', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    const attribControl = L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
    const attribEl = attribControl.getContainer();
    L.DomEvent.disableClickPropagation(attribEl);
    attribEl.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') return;
      attribEl.classList.toggle('expanded');
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const scoreByName = {};
    markersData.forEach(m => { scoreByName[m.name] = m; });

    let selectedCityName = null;
    let geoLayer = null;

    function featureStyle(feature) {
      const m = scoreByName[feature.properties.name];
      const color = m ? m.color : '#cccccc';
      const isSelected = m && selectedCityName === feature.properties.name;
      return {
        fillColor: color,
        fillOpacity: isSelected ? 0.65 : 0.45,
        color: color,
        weight: isSelected ? 2.5 : 1.5,
        opacity: isSelected ? 1.0 : 0.8,
      };
    }

    geoLayer = L.geoJSON(geoData, {
      style: featureStyle,
      onEachFeature: (feature, layer) => {
        layer.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          const m = scoreByName[feature.properties.name];
          if (!m) return;
          selectedCityName = feature.properties.name;
          geoLayer.setStyle(featureStyle);
          layer.setStyle({ fillOpacity: 0.65, weight: 2.5, opacity: 1.0 });
          layer.bringToFront();
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select', city: m }));
        });
      }
    }).addTo(map);

    // For MultiPolygon cities (e.g. split Caloocan), center on the largest sub-polygon
    function getVisualCenter(feature, layer) {
      if (feature.geometry.type === 'MultiPolygon') {
        let largest = null;
        let maxLen = 0;
        feature.geometry.coordinates.forEach(poly => {
          if (poly[0].length > maxLen) { maxLen = poly[0].length; largest = poly[0]; }
        });
        if (largest) {
          let minLat=Infinity, maxLat=-Infinity, minLng=Infinity, maxLng=-Infinity;
          largest.forEach(([lng, lat]) => {
            if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
            if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
          });
          return L.latLng((minLat + maxLat) / 2, (minLng + maxLng) / 2);
        }
      }
      return layer.getBounds().getCenter();
    }

    // Compute bounding-box area of the largest ring as a size proxy
    function getPolyArea(feature) {
      let ring;
      if (feature.geometry.type === 'Polygon') {
        ring = feature.geometry.coordinates[0];
      } else {
        let maxLen = 0;
        feature.geometry.coordinates.forEach(poly => {
          if (poly[0].length > maxLen) { maxLen = poly[0].length; ring = poly[0]; }
        });
      }
      if (!ring) return 0;
      let minLat=Infinity, maxLat=-Infinity, minLng=Infinity, maxLng=-Infinity;
      ring.forEach(([lng, lat]) => {
        if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
      });
      return (maxLat - minLat) * (maxLng - minLng);
    }

    const areas = {};
    geoData.features.forEach(f => { areas[f.properties.name] = getPolyArea(f); });
    const areaVals = Object.values(areas).filter(a => a > 0);
    const minArea = Math.min(...areaVals);
    const maxArea = Math.max(...areaVals);

    const cityMarkers = [];
    geoLayer.eachLayer((layer) => {
      const feature = layer.feature;
      const m = scoreByName[feature.properties.name];
      if (!m) return;
      const center = getVisualCenter(feature, layer);
      const t = maxArea > minArea ? (areas[feature.properties.name] - minArea) / (maxArea - minArea) : 0.5;
      const size = Math.round(22 + t * 14);
      const fs = Math.round(9 + t * 4);
      const isMatched = matchedCity && m.name === matchedCity;
      const markerSize = isMatched ? Math.max(size, 32) : size;
      const markerFs = isMatched ? Math.max(fs, 12) : fs;
      const matchClass = isMatched ? ' matched' : '';
      const matchLabel = isMatched ? '<div class="match-label">YOUR MATCH</div>' : '';
      const icon = L.divIcon({
        className: '',
        html: \`<div style="position:relative;">\${matchLabel}<div class="score-marker\${matchClass}" id="label-\${m.id}" style="color:\${m.color};border-color:\${isMatched ? '#161925' : m.color};width:\${markerSize}px;height:\${markerSize}px;font-size:\${markerFs}px;">\${Math.round(parseFloat(m.score))}</div></div>\`,
        iconSize: [markerSize, markerSize + (isMatched ? 18 : 0)],
        iconAnchor: [markerSize / 2, markerSize / 2 + (isMatched ? 18 : 0)],
      });
      const marker = L.marker([center.lat, center.lng], { icon, interactive: false, zIndexOffset: isMatched ? 500 : 100 }).addTo(map);
      cityMarkers.push(marker);
    });

    // Score bubbles make sense at city-scale; past a certain zoom the user
    // is looking at street level within one city, where a whole-city score
    // badge just clutters the view — fade them out above this threshold.
    const SCORE_MARKER_MAX_ZOOM = 13;
    function updateMarkerVisibility() {
      const show = map.getZoom() <= SCORE_MARKER_MAX_ZOOM;
      cityMarkers.forEach(mk => mk.setOpacity(show ? 1 : 0));
    }
    map.on('zoomend', updateMarkerVisibility);
    updateMarkerVisibility();

    // Tap map background to deselect
    map.on('click', () => {
      if (selectedCityName) {
        selectedCityName = null;
        geoLayer.setStyle(featureStyle);
      }
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'deselect' }));
    });

    // Update colors when domain filter changes
    window.updateMarkers = (newMarkers) => {
      newMarkers.forEach(m => {
        if (scoreByName[m.name]) {
          scoreByName[m.name].score = m.score;
          scoreByName[m.name].color = m.color;
        }
      });
      geoLayer.setStyle(featureStyle);
      newMarkers.forEach(m => {
        const el = document.getElementById('label-' + m.id);
        if (el) {
          el.textContent = Math.round(parseFloat(m.score));
          el.style.color = m.color;
          el.style.borderColor = m.color;
        }
      });
    };
  </script>
</body>
</html>
    `;
  };

  // Update markers when domain changes
  useEffect(() => {
    const markers = citiesWithQoL.map(city => {
      const score = getCityScore(city);
      const color = getScoreColor(score);
      return {
        id: city.id,
        name: city.name,
        score: score.toFixed(1),
        color: color,
      };
    });

    webViewRef.current?.injectJavaScript(`
      if (window.updateMarkers) {
        window.updateMarkers(${JSON.stringify(markers)});
      }
      true;
    `);
  }, [selectedDomain]);

  const handleWebViewLoad = () => {
    setMapReady(true);
  };

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'select') {
        const city = citiesWithQoL.find(c => c.id === data.city.id);
        setSelectedCity(city || null);
      } else if (data.type === 'deselect') {
        setSelectedCity(null);
      } else if (data.type === 'navigate') {
        navigation.navigate('CityDetail', {cityId: data.cityId});
      }
    } catch (e) {
      console.log('Message parse error:', e);
    }
  };

  const handleCenterMap = () => {
    webViewRef.current?.injectJavaScript(`map.setView([14.5995, 121.0], 11); true;`);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Map WebView */}
      <WebView
        ref={webViewRef}
        source={{html: generateMapHTML()}}
        style={styles.map}
        onMessage={handleMessage}
        onLoadEnd={handleWebViewLoad}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />

      {/* Top Filter Bar */}
      <SafeAreaView style={styles.topSafeArea} edges={['top']}>
        <View style={styles.filterBar}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedDomain === 'overall' && styles.filterChipActive,
            ]}
            onPress={() => setSelectedDomain('overall')}>
            <Text
              style={[
                styles.filterChipText,
                selectedDomain === 'overall' && styles.filterChipTextActive,
              ]}>
              Overall
            </Text>
          </TouchableOpacity>
          {QOL_DOMAINS.slice(0, 2).map(domain => (
            <TouchableOpacity
              key={domain.key}
              style={[
                styles.filterChip,
                selectedDomain === domain.key && styles.filterChipActive,
              ]}
              onPress={() => setSelectedDomain(domain.key)}>
              <Text
                style={[
                  styles.filterChipText,
                  selectedDomain === domain.key && styles.filterChipTextActive,
                ]}>
                {domain.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.moreButton}
            onPress={() => setShowFilters(true)}>
            <MaterialCommunityIcons
              name="tune-vertical"
              size={20}
              color={colors.sage}
            />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Legend */}
      <View style={[styles.legend, selectedCity ? {bottom: 80 + cardHeight + spacing.md} : null]}>
        <Text style={styles.legendTitle}>Score</Text>
        {Object.values(legendRanges).map(range => (
            <View key={range.label} style={styles.legendItem}>
              <View style={[styles.legendColor, {backgroundColor: range.color}]} />
              <Text style={styles.legendLabel}>{range.label}</Text>
            </View>
          ))}
      </View>

      {/* Center / GPS Button */}
      <TouchableOpacity
        style={[styles.locationButton, selectedCity ? {bottom: 80 + cardHeight + spacing.md} : null]}
        onPress={handleCenterMap}>
        <MaterialCommunityIcons
          name="crosshairs"
          size={22}
          color={colors.dark}
        />
      </TouchableOpacity>

      {/* Native City Bottom Card */}
      {selectedCity && (() => {
        const score = selectedCity.qolIndex.overallScore;
        const color = getScoreColor(score);
        return (
          <View
            style={styles.cityCard}
            onLayout={e => setCardHeight(e.nativeEvent.layout.height)}>
            <View style={styles.cityCardHeader}>
              <View style={styles.cityCardInfo}>
                <Text style={styles.cityCardName}>{selectedCity.name}</Text>
                <Text style={styles.cityCardRegion}>
                  {selectedCity.region.replace('National Capital Region', 'NCR')}
                </Text>
              </View>
              <View style={[styles.cityCardBadge, {backgroundColor: color + '20'}]}>
                <Text style={[styles.cityCardScore, {color}]}>{score.toFixed(1)}</Text>
                <Text style={[styles.cityCardScoreLabel, {color}]}>{getScoreLabel(score)}</Text>
              </View>
            </View>

            <View style={styles.cityMetrics}>
              {[
                {icon: 'home-outline', label: 'Housing', value: selectedCity.qolIndex.housingScore},
                {icon: 'hospital-box-outline', label: 'Health', value: selectedCity.qolIndex.healthScore},
                {icon: 'school-outline', label: 'Education', value: selectedCity.qolIndex.educationScore},
              ].map(m => (
                <View key={m.label} style={styles.metricPill}>
                  <MaterialCommunityIcons name={m.icon as any} size={14} color={colors.sage} />
                  <Text style={styles.metricLabel}>{m.label}</Text>
                  <Text style={styles.metricValue}>{m.value.toFixed(0)}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.detailButton}
              onPress={() => navigation.navigate('CityDetail', {cityId: selectedCity.id})}>
              <Text style={styles.detailButtonText}>View Details</Text>
              <MaterialCommunityIcons name="arrow-right" size={16} color={colors.dark} />
            </TouchableOpacity>
          </View>
        );
      })()}

      {/* Filters Modal — React Native's Modal, not Paper's. Paper's backdrop is
          a plain sibling view, and on Android `elevation` beats sibling order,
          so the map card, legend and tab bar stayed bright behind the dim. RN's
          Modal gets its own native window and covers everything. */}
      <Modal
        visible={showFilters}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowFilters(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowFilters(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Domain</Text>
              <TouchableOpacity onPress={() => setShowFilters(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.sage} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalChips}>
              <TouchableOpacity
                style={[
                  styles.modalChip,
                  selectedDomain === 'overall' && styles.modalChipActive,
                ]}
                onPress={() => {
                  setSelectedDomain('overall');
                  setShowFilters(false);
                }}>
                <MaterialCommunityIcons
                  name="chart-donut"
                  size={18}
                  color={selectedDomain === 'overall' ? colors.dark : colors.sage}
                />
                <Text
                  style={[
                    styles.modalChipText,
                    selectedDomain === 'overall' && styles.modalChipTextActive,
                  ]}>
                  Overall Score
                </Text>
              </TouchableOpacity>

              {QOL_DOMAINS.map(domain => (
                <TouchableOpacity
                  key={domain.key}
                  style={[
                    styles.modalChip,
                    selectedDomain === domain.key && styles.modalChipActive,
                  ]}
                  onPress={() => {
                    setSelectedDomain(domain.key);
                    setShowFilters(false);
                  }}>
                  <MaterialCommunityIcons
                    name={domain.icon as any}
                    size={18}
                    color={
                      selectedDomain === domain.key ? colors.dark : colors.sage
                    }
                  />
                  <Text
                    style={[
                      styles.modalChipText,
                      selectedDomain === domain.key && styles.modalChipTextActive,
                    ]}>
                    {domain.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  topSafeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dark,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.xl,
    padding: spacing.sm,
    ...shadows.lg,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    marginRight: spacing.xs,
  },
  filterChipActive: {
    backgroundColor: colors.mint,
  },
  filterChipText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sageLight,
  },
  filterChipTextActive: {
    color: colors.dark,
  },
  moreButton: {
    marginLeft: 'auto',
    padding: spacing.sm,
    backgroundColor: colors.darkLight,
    borderRadius: borderRadius.full,
  },
  legend: {
    position: 'absolute',
    bottom: 80,
    left: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    ...shadows.md,
  },
  legendTitle: {
    fontSize: typography.xs,
    fontWeight: typography.bold,
    color: colors.dark,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  legendColor: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  legendLabel: {
    fontSize: typography.xs,
    color: colors.textSecondary,
  },
  locationButton: {
    position: 'absolute',
    bottom: 80,
    right: spacing.md,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.md,
  },
  // City bottom card
  cityCard: {
    position: 'absolute',
    bottom: 80,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.lg,
  },
  cityCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  cityCardInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  cityCardName: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
    color: colors.dark,
  },
  cityCardRegion: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  cityCardBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  cityCardScore: {
    fontSize: typography.xl,
    fontWeight: typography.bold,
  },
  cityCardScoreLabel: {
    fontSize: typography.xs,
    fontWeight: typography.medium,
    marginTop: 1,
  },
  cityMetrics: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  metricPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  metricLabel: {
    fontSize: typography.xs,
    color: colors.textSecondary,
    flex: 1,
  },
  metricValue: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  detailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  detailButtonText: {
    fontSize: typography.sm,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 26, 26, 0.55)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    maxHeight: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    fontSize: typography.xl,
    fontWeight: typography.semibold,
    color: colors.dark,
  },
  modalChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  modalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background,
    gap: spacing.xs,
  },
  modalChipActive: {
    backgroundColor: colors.mint,
  },
  modalChipText: {
    fontSize: typography.sm,
    fontWeight: typography.medium,
    color: colors.sage,
  },
  modalChipTextActive: {
    color: colors.dark,
  },
});

export default ExploreScreen;
