// // AddBooks.js
// import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
// import {
//   Text,
//   TextInput,
//   StyleSheet,
//   Alert,
//   View,
//   TouchableOpacity,
//   Image,
//   ScrollView,
//   BackHandler,
//   ActivityIndicator,
//   KeyboardAvoidingView,
//   Platform,
//   useWindowDimensions,
// } from 'react-native';
// import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// import { useForm, Controller } from 'react-hook-form';
// import { Picker } from '@react-native-picker/picker';
// import { RadioButton } from 'react-native-paper';
// import Icon from 'react-native-vector-icons/MaterialIcons';
// import axios from 'axios';
// import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';

// import { AuthContext } from '../../../context/AuthContext.js';
// import { ThemeContext } from '../../../context/ThemeContext.js';
// import { API_BASE_URL } from '../../config/api.js';

// const ELEV = 2;

// const BOOK_TYPES = [
//   'Ficção',
//   'Não-ficção',
//   'Aventura',
//   'Terror',
//   'Romance',
//   'Fantasia',
//   'Ficção científica',
//   'Mistério',
//   'Suspense',
//   'Drama',
//   'Biografia',
//   'História',
//   'Autoajuda',
//   'Infantil',
//   'HQ / Mangá',
//   'Religião',
//   'Negócios',
//   'Tecnologia',
//   'Educação',
//   'Outro',
// ];

// const safeJsonParse = (val) => {
//   if (typeof val !== 'string') return val;
//   try {
//     return JSON.parse(val);
//   } catch {
//     return val;
//   }
// };

// const normalizeHttps = (url) => {
//   if (!url) return '';
//   const u = String(url).trim();
//   return u.startsWith('http://') ? u.replace('http://', 'https://') : u;
// };

// const pickBestThumbnail = (imageLinks) => {
//   if (!imageLinks) return '';
//   return (
//     imageLinks.extraLarge ||
//     imageLinks.large ||
//     imageLinks.medium ||
//     imageLinks.small ||
//     imageLinks.thumbnail ||
//     imageLinks.smallThumbnail ||
//     ''
//   );
// };

// const resolveIsbn = (industryIdentifiers = []) => {
//   if (!Array.isArray(industryIdentifiers) || industryIdentifiers.length === 0) return 'N/A';
//   const isbn13 = industryIdentifiers.find((x) => x?.type === 'ISBN_13')?.identifier;
//   const isbn10 = industryIdentifiers.find((x) => x?.type === 'ISBN_10')?.identifier;
//   const first = industryIdentifiers[0]?.identifier;
//   return isbn13 || isbn10 || first || 'N/A';
// };

// const digitsToInt = (val) => {
//   const n = parseInt(String(val ?? '').replace(/[^\d]/g, ''), 10);
//   return Number.isFinite(n) ? n : 0;
// };

// const mapApiCategoryToType = (cats = []) => {
//   const txt = String(cats?.[0] || '').toLowerCase();

//   const rules = [
//     { k: ['fiction', 'ficção'], v: 'Ficção' },
//     { k: ['nonfiction', 'não-ficção', 'nao-ficcao'], v: 'Não-ficção' },
//     { k: ['horror', 'terror'], v: 'Terror' },
//     { k: ['romance', 'love'], v: 'Romance' },
//     { k: ['fantasy', 'fantasia'], v: 'Fantasia' },
//     { k: ['science fiction', 'sci-fi', 'ficção científica'], v: 'Ficção científica' },
//     { k: ['mystery', 'mistério'], v: 'Mistério' },
//     { k: ['thriller', 'suspense'], v: 'Suspense' },
//     { k: ['adventure', 'aventura'], v: 'Aventura' },
//     { k: ['biography', 'biografia'], v: 'Biografia' },
//     { k: ['history', 'história'], v: 'História' },
//     { k: ['self-help', 'autoajuda'], v: 'Autoajuda' },
//     { k: ['children', 'infantil'], v: 'Infantil' },
//     { k: ['manga', 'comic', 'hq'], v: 'HQ / Mangá' },
//     { k: ['religion', 'religião'], v: 'Religião' },
//     { k: ['business', 'negócios'], v: 'Negócios' },
//     { k: ['technology', 'tecnologia'], v: 'Tecnologia' },
//     { k: ['education', 'educação'], v: 'Educação' },
//   ];

//   for (const r of rules) {
//     if (r.k.some((kk) => txt.includes(kk))) return r.v;
//   }
//   return '';
// };

// const decodeHtmlEntities = (input = '') => {
//   const str = String(input);

//   const named = {
//     amp: '&',
//     lt: '<',
//     gt: '>',
//     quot: '"',
//     apos: "'",
//     nbsp: ' ',
//   };

//   return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code) => {
//     if (code[0] === '#') {
//       const hex = code[1]?.toLowerCase() === 'x';
//       const num = parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
//       if (!Number.isFinite(num)) return m;
//       try {
//         return String.fromCodePoint(num);
//       } catch {
//         return m;
//       }
//     }
//     return named[code] ?? m;
//   });
// };

// const htmlToText = (html = '') => {
//   let txt = String(html || '');
//   txt = txt.replace(/<br\s*\/?>/gi, '\n');
//   txt = txt.replace(/<\/p>/gi, '\n');
//   txt = txt.replace(/<p[^>]*>/gi, '');
//   txt = txt.replace(/<li[^>]*>/gi, '• ');
//   txt = txt.replace(/<\/li>/gi, '\n');
//   txt = txt.replace(/<\/?(ul|ol)[^>]*>/gi, '');
//   txt = txt.replace(/<[^>]+>/g, '');
//   txt = decodeHtmlEntities(txt);
//   txt = txt.replace(/\u00a0/g, ' ');
//   txt = txt.replace(/[ \t]+\n/g, '\n');
//   txt = txt.replace(/\n{3,}/g, '\n\n');
//   return txt.trim();
// };

// // ✅ NORMALIZADOR: aceita vários formatos e retorna {id, selfLink, volumeInfo}
// const normalizeAnyBookPayloadToVolume = (payloadRaw) => {
//   let payload = safeJsonParse(payloadRaw);
//   if (!payload) return null;

//   if (payload?.book) payload = payload.book;
//   if (payload?.data) payload = payload.data;

//   if (Array.isArray(payload?.items) && payload.items.length) {
//     const first = payload.items.find((x) => x?.volumeInfo) || payload.items[0];
//     payload = first;
//   }

//   if (Array.isArray(payload) && payload.length) {
//     const first = payload.find((x) => x?.volumeInfo) || payload[0];
//     payload = first;
//   }

//   const looksLikeVolumeInfo =
//     payload?.title || payload?.authors || payload?.imageLinks || payload?.industryIdentifiers;

//   if (!payload?.volumeInfo && looksLikeVolumeInfo) {
//     payload = { id: null, selfLink: null, volumeInfo: payload };
//   }

//   if (!payload?.volumeInfo) return null;
//   return payload;
// };

// // ✅ imagem com fallback + log (útil pro caso APK vs emulador)
// const normalizeCoverUrl = (u) => {
//   let s = (u ?? '').toString().trim();
//   if (!s) return '';
//   if (s.startsWith('http://')) s = 'https://' + s.slice(7);
//   return encodeURI(s);
// };

// const CoverImage = React.memo(({ uri, style, labelColor }) => {
//   const [failed, setFailed] = useState(false);
//   const normalized = useMemo(() => normalizeCoverUrl(uri), [uri]);

//   useEffect(() => setFailed(false), [normalized]);

//   if (!normalized || failed) {
//     return (
//       <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
//         <Icon name="image-not-supported" size={34} color={labelColor} />
//         <Text style={{ marginTop: 6, color: labelColor, fontWeight: '900' }}>
//           Capa indisponível
//         </Text>
//       </View>
//     );
//   }

//   return (
//     <Image
//       source={{ uri: normalized }}
//       style={style}
//       resizeMode="cover"
//       onError={(e) => {
//         setFailed(true);
//         console.log('[AddBooks/CoverImage] FAIL:', normalized, e?.nativeEvent?.error);
//       }}
//     />
//   );
// });

// export default function AddBooks() {
//   const navigation = useNavigation();
//   const route = useRoute();
//   const insets = useSafeAreaInsets();
//   const { width } = useWindowDimensions();

//   // ✅ aceita vários nomes vindos da tela anterior
//   const rawParam =
//     route.params?.book ??
//     route.params?.item ??
//     route.params?.selectedBook ??
//     route.params?.data ??
//     null;

//   const { userMongoId } = useContext(AuthContext);
//   const { theme, navTheme } = useContext(ThemeContext);
//   const isDark = navTheme?.dark;

//   // ✅ capa responsiva
//   const coverHeight = useMemo(() => {
//     // entre 180 e 300, proporcional à largura
//     const h = Math.round(width * 1.25);
//     return Math.max(180, Math.min(300, h));
//   }, [width]);

//   const styles = useMemo(
//     () => makeStyles(theme, isDark, insets, coverHeight),
//     [theme, isDark, insets.top, insets.bottom, coverHeight]
//   );

//   const { control, handleSubmit, setValue, getValues, reset } = useForm({
//     defaultValues: { shelf: '', bookType: '' },
//   });

//   const [bookDetails, setBookDetails] = useState(null);
//   const [loadingDetails, setLoadingDetails] = useState(false);

//   const [shelves, setShelves] = useState([]);
//   const [shelfMode, setShelfMode] = useState('select'); // select | create
//   const [selectedShelf, setSelectedShelf] = useState('');
//   const [newShelfName, setNewShelfName] = useState('');

//   const [selectedType, setSelectedType] = useState('');
//   const [isOtherType, setIsOtherType] = useState(false);
//   const [customType, setCustomType] = useState('');

//   const [isPublic, setIsPublic] = useState(false);
//   const [notifyFriends, setNotifyFriends] = useState(false);

//   const [statusUi, setStatusUi] = useState('Não lido');
//   const [rating, setRating] = useState(0);
//   const [currentPage, setCurrentPage] = useState('');

//   const [apiAverageRating, setApiAverageRating] = useState(null);
//   const [apiRatingsCount, setApiRatingsCount] = useState(0);

//   const [image, setImage] = useState('');
//   const [isSaving, setIsSaving] = useState(false);

//   const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

//   const goBackToSearchBooks = useCallback(() => {
//     const current = navigation.getState?.();
//     const currentNames = current?.routeNames || [];
//     if (currentNames.includes('SearchBooks')) {
//       navigation.navigate('SearchBooks');
//       return;
//     }

//     const parent = navigation.getParent?.();
//     const parentState = parent?.getState?.();
//     const parentNames = parentState?.routeNames || [];
//     if (parent && parentNames.includes('SearchBooks')) {
//       parent.navigate('SearchBooks');
//       return;
//     }

//     if (navigation.canGoBack?.()) navigation.goBack();
//   }, [navigation]);

//   useEffect(() => {
//     try {
//       const keys = Object.keys(route.params || {});
//       console.log('[AddBooks] route.params keys:', keys);
//       console.log('[AddBooks] rawParam type:', typeof rawParam);
//       if (typeof rawParam === 'object') {
//         console.log('[AddBooks] rawParam sample keys:', Object.keys(rawParam || {}).slice(0, 12));
//       }
//     } catch {}
//   }, [rawParam, route.params]);

//   useEffect(() => {
//     const unsub = navigation.addListener('blur', () => {
//       reset();
//       setBookDetails(null);
//       setLoadingDetails(false);

//       setImage('');
//       setShelves([]);
//       setShelfMode('select');
//       setSelectedShelf('');
//       setNewShelfName('');

//       setSelectedType('');
//       setIsOtherType(false);
//       setCustomType('');

//       setIsPublic(false);
//       setNotifyFriends(false);

//       setStatusUi('Não lido');
//       setRating(0);
//       setCurrentPage('');

//       setApiAverageRating(null);
//       setApiRatingsCount(0);

//       setIsSaving(false);
//     });
//     return unsub;
//   }, [navigation, reset]);

//   useFocusEffect(
//     useCallback(() => {
//       const onBackPress = () => {
//         Alert.alert('Voltar', 'Deseja salvar as alterações antes de sair?', [
//           { text: 'Não', style: 'cancel', onPress: () => navigation.goBack() },
//           { text: 'Sim', onPress: handleSubmit(handleSaveChanges) },
//         ]);
//         return true;
//       };
//       const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
//       return () => sub.remove();
//     }, [navigation, handleSubmit])
//   );

//   // ✅ Carrega livro vindo da API (qualquer formato)
//   useEffect(() => {
//     let alive = true;

//     const applyFromVolume = (vol) => {
//       if (!alive || !vol?.volumeInfo) return;

//       setBookDetails(vol);
//       const vi = vol.volumeInfo;

//       const thumb = normalizeHttps(pickBestThumbnail(vi.imageLinks));
//       setImage(thumb);

//       const cats = vi.categories || [];
//       const mapped = mapApiCategoryToType(cats);
//       if (mapped) {
//         setSelectedType(mapped);
//         setValue('bookType', mapped);
//         setIsOtherType(false);
//         setCustomType('');
//       }

//       const apiRatingRaw =
//         vi.averageRating ??
//         vi.ratingsAverage ??
//         route.params?.apiRating ??
//         null;

//       const apiCountRaw =
//         vi.ratingsCount ??
//         route.params?.apiRatingsCount ??
//         0;

//       if (apiRatingRaw != null && !Number.isNaN(Number(apiRatingRaw))) {
//         const avg = Number(apiRatingRaw);
//         setApiAverageRating(avg);
//         setApiRatingsCount(digitsToInt(apiCountRaw));

//         const normalizedStars = clamp(Math.round(avg), 1, 5);
//         setRating(normalizedStars);
//       } else {
//         setApiAverageRating(null);
//         setApiRatingsCount(0);
//       }
//     };

//     const fetchDetailIfPossible = async (vol) => {
//       const selfLink = normalizeHttps(vol?.selfLink);
//       const id = vol?.id;
//       if (!selfLink && !id) return;

//       try {
//         setLoadingDetails(true);

//         const url =
//           selfLink ||
//           `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(
//             id
//           )}?projection=full&fields=id,selfLink,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,averageRating,ratingsCount,industryIdentifiers,imageLinks,pageCount,categories,language)`;

//         const res = await fetch(url);
//         if (!res.ok) return;
//         const data = await res.json();
//         applyFromVolume(data);
//       } catch {
//         // ignore
//       } finally {
//         if (alive) setLoadingDetails(false);
//       }
//     };

//     const normalized = normalizeAnyBookPayloadToVolume(rawParam);

//     console.log('[AddBooks] normalized ok?', !!normalized);
//     if (!normalized) {
//       setBookDetails(null);
//       setImage('');
//       setApiAverageRating(null);
//       setApiRatingsCount(0);
//       return () => {
//         alive = false;
//       };
//     }

//     applyFromVolume(normalized);
//     fetchDetailIfPossible(normalized);

//     return () => {
//       alive = false;
//     };
//   }, [rawParam, route.params?.apiRating, route.params?.apiRatingsCount, setValue]);

//   // Prateleiras do backend
//   useEffect(() => {
//     const normalizeShelf = (s) => String(s || '').trim().replace(/\s+/g, ' ');

//     const fetchShelves = async () => {
//       try {
//         const res = await fetch(`${API_BASE_URL}/books/${userMongoId}/shelves`);
//         if (!res.ok) {
//           setShelves([]);
//           return;
//         }
//         const data = await res.json();
//         const list = Array.isArray(data) ? data : [];

//         setShelves(
//           list
//             .map(normalizeShelf)
//             .filter(Boolean)
//             .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
//             .sort((a, b) => a.localeCompare(b, 'pt-BR'))
//         );
//       } catch {
//         setShelves([]);
//       }
//     };

//     if (userMongoId) fetchShelves();
//   }, [userMongoId]);

//   const normStatusForApi = (ui) => {
//     switch (ui) {
//       case 'Lido':
//         return 'lido';
//       case 'Lendo':
//         return 'lendo';
//       default:
//         return 'não lido';
//     }
//   };

//   const vi = bookDetails?.volumeInfo || {};
//   const title = String(vi.title || '').trim();
//   const authors = Array.isArray(vi.authors) ? vi.authors.join(', ') : String(vi.authors || '').trim();
//   const publisher = String(vi.publisher || '').trim();
//   const publishedDate = String(vi.publishedDate || '').trim();
//   const descriptionRaw = (vi.description ?? bookDetails?.searchInfo?.textSnippet ?? '').toString();
//   const description = htmlToText(descriptionRaw);
//   const pageCount = digitsToInt(vi.pageCount || 0);
//   const categories = Array.isArray(vi.categories) ? vi.categories : [];
//   const isbn = resolveIsbn(vi.industryIdentifiers || []);

//   const deriveShelf = () => {
//     const created = newShelfName.trim();
//     if (shelfMode === 'create' && created) return created;
//     if (selectedShelf) return selectedShelf;

//     const fromForm = String(getValues('shelf') || '').trim();
//     if (fromForm) return fromForm;

//     const firstCategory = categories?.[0] ? String(categories[0]).trim() : '';
//     if (firstCategory) return firstCategory;

//     return 'Outros';
//   };

//   const deriveBookType = () => {
//     if (selectedType === 'Outro') {
//       const ct = customType.trim();
//       return ct || 'Outro';
//     }
//     if (selectedType && selectedType !== 'Outro') return selectedType;

//     const mapped = mapApiCategoryToType(categories);
//     if (mapped) return mapped;

//     const fromForm = String(getValues('bookType') || '').trim();
//     if (fromForm) return fromForm;

//     return 'Outro';
//   };

//   const handleCreateShelfAndSelect = () => {
//     const name = newShelfName.trim();
//     if (!name) {
//       Alert.alert('Atenção', 'Digite o nome da prateleira.');
//       return;
//     }
//     setSelectedShelf(name);
//     setValue('shelf', name);
//     setShelfMode('select');
//     Alert.alert('Pronto!', `Prateleira "${name}" selecionada.`);
//   };

//   const handleSaveChanges = async () => {
//     try {
//       if (!bookDetails?.volumeInfo) {
//         Alert.alert('Atenção', 'Não foi possível carregar os dados do livro pela API.');
//         return;
//       }

//       setIsSaving(true);

//       const shelf = deriveShelf();
//       const bookType = deriveBookType();

//       const payloadBase = {
//         title: title || 'Título Desconhecido',
//         author: authors || 'Autor Desconhecido',
//         isbn: isbn || 'N/A',
//         publisher: publisher || 'Desconhecido',
//         publishedDate: publishedDate || 'N/A',
//         description: description || 'Sem descrição',
//         image_url: image || '',
//         page_count: pageCount > 0 ? pageCount : undefined,

//         visibility: isPublic ? 'public' : 'private',
//         status: normStatusForApi(statusUi),
//         owner_id: userMongoId,

//         prateleira: shelf,
//         genre: bookType,

//         api_average_rating: apiAverageRating ?? undefined,
//         api_ratings_count: apiRatingsCount ?? undefined,

//         source: {
//           provider: 'google_books',
//           volumeId: bookDetails?.id || null,
//           selfLink: bookDetails?.selfLink || null,
//         },
//       };

//       Object.keys(payloadBase).forEach((k) => payloadBase[k] === undefined && delete payloadBase[k]);

//       const ratingNum = digitsToInt(rating);
//       if (ratingNum >= 1) payloadBase.rating = ratingNum;

//       const currentPageNum = digitsToInt(currentPage);
//       if (statusUi === 'Lendo' && currentPageNum > 0) {
//         payloadBase.currentPage = pageCount > 0 ? Math.min(currentPageNum, pageCount) : currentPageNum;
//       }

//       const res = await fetch(`${API_BASE_URL}/books`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify(payloadBase),
//       });

//       if (!res.ok) {
//         const msg = await res.text().catch(() => 'Erro ao cadastrar o livro');
//         throw new Error(msg || 'Erro ao cadastrar o livro');
//       }

//       const created = await res.json();

//       if (notifyFriends && created?._id) {
//         try {
//           await axios.post(`${API_BASE_URL}/notifications`, {
//             messageType: 'bookAdded',
//             recipient_id: 'allFriends',
//             book_id: created._id,
//             user_id: userMongoId,
//             created_at: new Date().toISOString(),
//           });
//         } catch (err) {
//           console.warn('Falha ao notificar amigos:', err?.response?.data || err?.message);
//         }
//       }

//       Alert.alert('Sucesso', 'Livro cadastrado com sucesso!');
//       navigation.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { newBookAdded: true } });
//     } catch (e) {
//       console.error(e);
//       Alert.alert('Erro', 'Não foi possível cadastrar o livro.');
//     } finally {
//       setIsSaving(false);
//     }
//   };

//   const TypeChip = ({ label }) => {
//     const active = selectedType === label;
//     return (
//       <TouchableOpacity
//         onPress={() => {
//           setSelectedType(label);
//           setValue('bookType', label);

//           const other = label === 'Outro';
//           setIsOtherType(other);
//           if (!other) setCustomType('');
//         }}
//         activeOpacity={0.85}
//         style={[styles.pill, active && styles.pillSelected]}
//       >
//         <Icon
//           name={active ? 'check-circle' : 'local-offer'}
//           size={14}
//           color={active ? styles.pillIconSelected.color : styles.pillIcon.color}
//           style={styles.pillIcon}
//         />
//         <Text style={[styles.pillTxt, active && styles.pillTxtSelected]} numberOfLines={1}>
//           {label}
//         </Text>
//       </TouchableOpacity>
//     );
//   };

//   return (
//     <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
//       {/* Appbar (agora respeita notch/status bar via insets) */}
//       <View style={styles.appbar}>
//         <TouchableOpacity onPress={goBackToSearchBooks} style={styles.iconBtn}>
//           <Icon name="arrow-back" size={24} color={styles.onPrimary.color} />
//         </TouchableOpacity>

//         <Text style={styles.appbarTitle} numberOfLines={1} ellipsizeMode="tail">
//           Adicionar Livro
//         </Text>

//         <TouchableOpacity onPress={handleSubmit(handleSaveChanges)} style={[styles.iconBtn, styles.iconBtnRight]}>
//           <Icon name="check" size={22} color={styles.onPrimary.color} />
//         </TouchableOpacity>
//       </View>

//       <KeyboardAvoidingView
//         style={{ flex: 1 }}
//         behavior={Platform.OS === 'ios' ? 'padding' : undefined}
//         keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
//       >
//         <ScrollView
//           contentContainerStyle={styles.scroll}
//           keyboardShouldPersistTaps="handled"
//         >
//           {/* Card: capa + infos */}
//           <View style={styles.card}>
//             {loadingDetails ? (
//               <View style={[styles.cover, styles.coverEmpty]}>
//                 <ActivityIndicator size="large" color={styles.secondary.color} />
//                 <Text style={[styles.smallMuted, { marginTop: 10 }]}>Carregando dados da API…</Text>
//               </View>
//             ) : (
//               <CoverImage uri={image} style={styles.cover} labelColor={styles.label.color} />
//             )}

//             <Text style={styles.title} numberOfLines={2}>
//               {title || 'Título indisponível na API'}
//             </Text>

//             <Text style={styles.subtitle} numberOfLines={1}>
//               {authors || 'Autor indisponível na API'}
//             </Text>

//             <View style={styles.metaRow}>
//               {!!publisher && (
//                 <View style={styles.metaChip}>
//                   <Icon name="apartment" size={14} color={styles.text.color} />
//                   <Text style={styles.metaChipTxt} numberOfLines={1}>{publisher}</Text>
//                 </View>
//               )}

//               {!!publishedDate && (
//                 <View style={styles.metaChip}>
//                   <Icon name="event" size={14} color={styles.text.color} />
//                   <Text style={styles.metaChipTxt}>{publishedDate}</Text>
//                 </View>
//               )}

//               <View style={styles.metaChip}>
//                 <Icon name="menu-book" size={14} color={styles.text.color} />
//                 <Text style={styles.metaChipTxt}>
//                   {pageCount > 0 ? `${pageCount} págs` : 'Páginas: não informado'}
//                 </Text>
//               </View>

//               {!!isbn && isbn !== 'N/A' && (
//                 <View style={styles.metaChip}>
//                   <Icon name="qr-code" size={14} color={styles.text.color} />
//                   <Text style={styles.metaChipTxt} numberOfLines={1}>{isbn}</Text>
//                 </View>
//               )}

//               <View style={styles.metaChip}>
//                 <Icon name="star" size={14} color={styles.primary.color} />
//                 <Text style={styles.metaChipTxt}>
//                   {apiAverageRating != null
//                     ? `${apiAverageRating.toFixed(1)}${apiRatingsCount > 0 ? ` (${apiRatingsCount})` : ''}`
//                     : 'Sem nota (API)'}
//                 </Text>
//               </View>
//             </View>

//             <Text style={styles.smallMuted} numberOfLines={2}>
//               Categorias (API): {categories?.length ? categories.join(', ') : 'não informado'}
//             </Text>

//             {description ? (
//               <Text style={styles.desc} numberOfLines={8}>{description}</Text>
//             ) : (
//               <Text style={styles.desc}>Descrição não informada pela API.</Text>
//             )}
//           </View>

//           {/* Tipo do livro */}
//           <View style={styles.card}>
//             <View style={styles.rowBetween}>
//               <Text style={styles.sectionTitle}>Gênero do livro</Text>
//               <TouchableOpacity onPress={() => Alert.alert('Tipo do livro', 'Você pode ajustar manualmente.')}>
//                 <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
//               </TouchableOpacity>
//             </View>

//             <Text style={styles.smallMuted}>Toque para selecionar</Text>

//             <View style={styles.pillsWrap}>
//               {BOOK_TYPES.map((t) => (
//                 <TypeChip key={t} label={t} />
//               ))}
//             </View>

//             {isOtherType && (
//               <TextInput
//                 style={[styles.input, { marginTop: 10 }]}
//                 placeholder="Digite o tipo (ex.: Distopia)"
//                 value={customType}
//                 onChangeText={(txt) => {
//                   setCustomType(txt);
//                   setValue('bookType', txt);
//                 }}
//                 placeholderTextColor={styles.label.color}
//               />
//             )}
//           </View>

//           {/* Prateleira */}
//           <View style={styles.card}>
//             <View style={styles.rowBetween}>
//               <Text style={styles.sectionTitle}>Prateleira</Text>
//               <TouchableOpacity onPress={() => Alert.alert('Prateleira', 'Organize como quiser (Favoritos, 2025, etc).')}>
//                 <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
//               </TouchableOpacity>
//             </View>

//             <Text style={styles.smallMuted}>Onde este livro vai ficar?</Text>

//             <View style={styles.segmented}>
//               <TouchableOpacity
//                 style={[styles.segBtn, shelfMode === 'select' && styles.segBtnActive]}
//                 onPress={() => setShelfMode('select')}
//                 activeOpacity={0.85}
//               >
//                 <Icon
//                   name="library-books"
//                   size={18}
//                   color={shelfMode === 'select' ? styles.text.color : styles.textSecondary.color}
//                 />
//                 <Text style={[styles.segTxt, shelfMode === 'select' && styles.segTxtActive]}>Escolher</Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={[styles.segBtn, shelfMode === 'create' && styles.segBtnActive]}
//                 onPress={() => setShelfMode('create')}
//                 activeOpacity={0.85}
//               >
//                 <Icon
//                   name="add-circle-outline"
//                   size={18}
//                   color={shelfMode === 'create' ? styles.text.color : styles.textSecondary.color}
//                 />
//                 <Text style={[styles.segTxt, shelfMode === 'create' && styles.segTxtActive]}>Criar</Text>
//               </TouchableOpacity>
//             </View>

//             <Controller
//               control={control}
//               name="shelf"
//               render={({ field: { onChange } }) => (
//                 <>
//                   {shelfMode === 'select' ? (
//                     <View style={styles.pickerWrap}>
//                       <Picker
//                         selectedValue={selectedShelf}
//                         onValueChange={(val) => {
//                           setSelectedShelf(val);
//                           onChange(val);
//                         }}
//                         style={styles.pickerStyle}
//                         dropdownIconColor={styles.text.color}
//                       >
//                         <Picker.Item label="Selecione uma prateleira" value="" />
//                         {shelves.map((s) => (
//                           <Picker.Item key={s} label={s} value={s} />
//                         ))}
//                       </Picker>
//                     </View>
//                   ) : (
//                     <View style={{ marginTop: 10 }}>
//                       <TextInput
//                         style={styles.input}
//                         placeholder="Nome da nova prateleira (ex.: Favoritos)"
//                         value={newShelfName}
//                         onChangeText={(txt) => {
//                           setNewShelfName(txt);
//                           onChange(txt);
//                         }}
//                         placeholderTextColor={styles.label.color}
//                       />

//                       <TouchableOpacity
//                         style={[styles.btn, styles.secondaryBtn]}
//                         onPress={handleCreateShelfAndSelect}
//                         activeOpacity={0.85}
//                       >
//                         <Icon name="add" size={18} color={styles.text.color} />
//                         <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>
//                           Criar e selecionar
//                         </Text>
//                       </TouchableOpacity>
//                     </View>
//                   )}
//                 </>
//               )}
//             />
//           </View>

//           {/* Opções */}
//           <View style={styles.card}>
//             <Text style={styles.sectionTitle}>Opções</Text>

//             <Text style={styles.labelText}>Deixar visível?</Text>
//             <View style={styles.radioRow}>
//               <RadioButton
//                 value="public"
//                 status={isPublic ? 'checked' : 'unchecked'}
//                 onPress={() => setIsPublic(true)}
//                 color={styles.primary.color}
//                 uncheckedColor={styles.label.color}
//               />
//               <Text style={styles.radioTxt}>Público</Text>

//               <View style={{ width: 18 }} />
//               <RadioButton
//                 value="private"
//                 status={!isPublic ? 'checked' : 'unchecked'}
//                 onPress={() => setIsPublic(false)}
//                 color={styles.primary.color}
//                 uncheckedColor={styles.label.color}
//               />
//               <Text style={styles.radioTxt}>Privado</Text>
//             </View>

//             <Text style={[styles.labelText, { marginTop: 10 }]}>Notificar amigos?</Text>
//             <View style={styles.radioRow}>
//               <RadioButton
//                 value="yes"
//                 status={notifyFriends ? 'checked' : 'unchecked'}
//                 onPress={() => setNotifyFriends(true)}
//                 color={styles.primary.color}
//                 uncheckedColor={styles.label.color}
//               />
//               <Text style={styles.radioTxt}>Sim</Text>

//               <View style={{ width: 18 }} />
//               <RadioButton
//                 value="no"
//                 status={!notifyFriends ? 'checked' : 'unchecked'}
//                 onPress={() => setNotifyFriends(false)}
//                 color={styles.primary.color}
//                 uncheckedColor={styles.label.color}
//               />
//               <Text style={styles.radioTxt}>Não</Text>
//             </View>
//           </View>

//           {/* Leitura + Avaliação */}
//           <View style={styles.card}>
//             <Text style={styles.sectionTitle}>Leitura</Text>

//             <RadioButton.Group
//               onValueChange={(val) => {
//                 setStatusUi(val);
//                 if (val === 'Não lido') setCurrentPage('');
//               }}
//               value={statusUi}
//             >
//               <View style={styles.radioRowWrap}>
//                 {['Lido', 'Lendo', 'Não lido'].map((opt) => (
//                   <View key={opt} style={styles.radioItem}>
//                     <RadioButton value={opt} color={styles.primary.color} uncheckedColor={styles.label.color} />
//                     <Text style={styles.radioTxt}>{opt}</Text>
//                   </View>
//                 ))}
//               </View>
//             </RadioButton.Group>

//             {statusUi === 'Lendo' && (
//               <TextInput
//                 style={[styles.input, { marginTop: 6 }]}
//                 placeholder="Página atual"
//                 keyboardType="numeric"
//                 value={currentPage}
//                 onChangeText={setCurrentPage}
//                 placeholderTextColor={styles.label.color}
//               />
//             )}

//             <Text style={[styles.labelText, { marginTop: 10 }]}>Avaliação</Text>

//             {apiAverageRating != null ? (
//               <Text style={styles.smallMuted}>
//                 Avaliação Google: {apiAverageRating.toFixed(1)}
//                 {apiRatingsCount > 0 ? ` (${apiRatingsCount} avaliações)` : ''}
//               </Text>
//             ) : (
//               <Text style={styles.smallMuted}>Avaliação Google: não informada</Text>
//             )}

//             <View style={styles.stars}>
//               {[1, 2, 3, 4, 5].map((star) => (
//                 <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.8}>
//                   <Icon
//                     name={star <= rating ? 'star' : 'star-border'}
//                     size={28}
//                     color={star <= rating ? styles.primary.color : styles.border.color}
//                   />
//                 </TouchableOpacity>
//               ))}
//             </View>
//           </View>

//           <TouchableOpacity
//             style={[styles.btn, styles.primaryBtn]}
//             onPress={handleSubmit(handleSaveChanges)}
//             activeOpacity={0.9}
//           >
//             <Text style={styles.btnTxt}>Adicionar Livro</Text>
//           </TouchableOpacity>

//           <View style={{ height: 24 }} />
//         </ScrollView>
//       </KeyboardAvoidingView>

//       {isSaving && (
//         <View style={styles.loadingOverlay}>
//           <View style={styles.loadingCard}>
//             <ActivityIndicator size="large" color={styles.secondary.color} />
//             <Text style={{ marginTop: 8, color: styles.textSecondary.color, fontWeight: '700' }}>
//               Salvando…
//             </Text>
//           </View>
//         </View>
//       )}
//     </SafeAreaView>
//   );
// }

// // ---------- Styles ----------
// function makeStyles(theme, isDark, insets, coverHeight) {
//   const t = theme || {};
//   const bg = t.bg ?? (isDark ? '#0B1220' : '#F8F9FA');
//   const card = t.card ?? '#FFFFFF';
//   const border = t.border ?? '#E0E0E0';
//   const text = t.text ?? '#2D3436';
//   const textSecondary = t.textSecondary ?? '#636E72';
//   const label = t.label ?? '#B2BEC3';
//   const primary = t.primary ?? '#F3D00F';
//   const secondary = t.secondary ?? '#4E8CFF';
//   const onPrimary = '#111827';

//   return StyleSheet.create({
//     root: { flex: 1, backgroundColor: bg },

//     onPrimary: { color: onPrimary },
//     primary: { color: primary },
//     secondary: { color: secondary },
//     text: { color: text },
//     textSecondary: { color: textSecondary },
//     label: { color: label },
//     border: { color: border },

//     // ✅ appbar com safe area
//     appbar: {
//       backgroundColor: primary,
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 12,
//       paddingTop: Math.max(10, (insets?.top ?? 0) + 6),
//       paddingBottom: 10,
//       borderBottomWidth: 1,
//       borderBottomColor: '#F6E68B',
//       gap: 10,
//     },

//     iconBtn: {
//       width: 42,
//       height: 42,
//       borderRadius: 12,
//       alignItems: 'center',
//       justifyContent: 'center',
//       backgroundColor: 'rgba(0,0,0,0.05)',
//     },
//     iconBtnRight: { backgroundColor: '#FDE68A' },
//     appbarTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '900', color: onPrimary },

//     // ✅ scroll com padding bottom considerando safe area inferior
//     scroll: { padding: 16, paddingBottom: 28 + (insets?.bottom ?? 0) },

//     card: {
//       backgroundColor: card,
//       borderRadius: 16,
//       padding: 14,
//       borderWidth: 1,
//       borderColor: border,
//       marginBottom: 12,
//       elevation: ELEV,
//       shadowColor: '#000',
//       shadowOpacity: 0.05,
//       shadowRadius: 6,
//       shadowOffset: { width: 0, height: 2 },
//     },

//     // ✅ capa responsiva
//     cover: {
//       width: '100%',
//       height: coverHeight,
//       borderRadius: 12,
//       backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#EEE',
//     },
//     coverEmpty: { alignItems: 'center', justifyContent: 'center' },

//     title: { marginTop: 10, fontSize: 18, fontWeight: '900', color: text },
//     subtitle: { marginTop: 4, fontSize: 13, fontWeight: '700', color: textSecondary },

//     metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
//     metaChip: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 6,
//       paddingHorizontal: 10,
//       paddingVertical: 6,
//       borderRadius: 999,
//       borderWidth: 1,
//       borderColor: border,
//       backgroundColor: bg,
//       maxWidth: '100%',
//       flexShrink: 1,
//     },
//     metaChipTxt: { fontSize: 12, fontWeight: '800', color: text, flexShrink: 1, minWidth: 0 },

//     smallMuted: { marginTop: 10, color: textSecondary, fontSize: 12, fontWeight: '700' },
//     desc: { marginTop: 8, color: textSecondary, lineHeight: 18 },

//     rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
//     sectionTitle: { fontSize: 14, fontWeight: '900', color: text },

//     pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
//     pill: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 8,
//       paddingVertical: 10,
//       paddingHorizontal: 12,
//       borderRadius: 999,
//       backgroundColor: card,
//       borderWidth: 1,
//       borderColor: border,
//       maxWidth: '100%',
//     },
//     pillSelected: { backgroundColor: primary, borderColor: '#F6E68B' },
//     pillIcon: { color: '#6B7280' },
//     pillIconSelected: { color: onPrimary },
//     pillTxt: { color: text, fontWeight: '900', fontSize: 13, flexShrink: 1 },
//     pillTxtSelected: { color: onPrimary },

//     segmented: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
//     segBtn: {
//       flexGrow: 1,
//       minWidth: 140,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       gap: 8,
//       paddingVertical: 10,
//       borderRadius: 10,
//       borderWidth: 1,
//       borderColor: border,
//       backgroundColor: card,
//     },
//     segBtnActive: {
//       borderColor: '#F6E68B',
//       backgroundColor: isDark ? 'rgba(243,208,15,0.12)' : 'rgba(243,208,15,0.18)',
//     },
//     segTxt: { fontSize: 13, fontWeight: '900', color: textSecondary },
//     segTxtActive: { color: text },

//     pickerWrap: {
//       marginTop: 10,
//       borderWidth: 1,
//       borderColor: border,
//       borderRadius: 12,
//       overflow: 'hidden',
//       backgroundColor: card,
//     },
//     pickerStyle: { color: text, height: 48, width: '100%' },

//     input: {
//       marginTop: 10,
//       borderWidth: 1,
//       borderColor: border,
//       borderRadius: 12,
//       paddingHorizontal: 12,
//       paddingVertical: 10,
//       color: text,
//       backgroundColor: card,
//       fontWeight: '700',
//     },

//     labelText: { marginTop: 8, color: textSecondary, fontWeight: '800' },

//     radioRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
//     radioRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
//     radioItem: { flexDirection: 'row', alignItems: 'center' },
//     radioTxt: { color: text, fontWeight: '800' },

//     stars: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },

//     btn: {
//       marginTop: 4,
//       borderRadius: 12,
//       paddingVertical: 12,
//       alignItems: 'center',
//       justifyContent: 'center',
//       borderWidth: 1,
//       borderColor: border,
//       backgroundColor: card,
//     },
//     primaryBtn: { backgroundColor: primary, borderColor: '#F6E68B' },
//     secondaryBtn: { marginTop: 10, backgroundColor: 'transparent', borderColor: border, flexDirection: 'row' },
//     btnTxt: { fontWeight: '900', color: onPrimary },

//     loadingOverlay: {
//       position: 'absolute',
//       top: 0,
//       left: 0,
//       right: 0,
//       bottom: 0,
//       backgroundColor: 'rgba(0,0,0,0.25)',
//       alignItems: 'center',
//       justifyContent: 'center',
//     },
//     loadingCard: {
//       backgroundColor: card,
//       borderRadius: 16,
//       padding: 16,
//       borderWidth: 1,
//       borderColor: border,
//       width: 200,
//       alignItems: 'center',
//       elevation: 3,
//     },
//   });
// }



// AddBooks.js
import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  Text,
  TextInput,
  StyleSheet,
  Alert,
  View,
  TouchableOpacity,
  Image,
  ScrollView,
  BackHandler,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useForm, Controller } from 'react-hook-form';
import { Picker } from '@react-native-picker/picker';
import { RadioButton } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

const ELEV = 2;

const BOOK_TYPES = [
  'Ficção',
  'Não-ficção',
  'Aventura',
  'Terror',
  'Romance',
  'Fantasia',
  'Ficção científica',
  'Mistério',
  'Suspense',
  'Drama',
  'Biografia',
  'História',
  'Autoajuda',
  'Infantil',
  'HQ / Mangá',
  'Religião',
  'Negócios',
  'Tecnologia',
  'Educação',
  'Outro',
];

const safeJsonParse = (val) => {
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return val;
  }
};

const normalizeHttps = (url) => {
  if (!url) return '';
  const u = String(url).trim();
  return u.startsWith('http://') ? u.replace('http://', 'https://') : u;
};

const pickBestThumbnail = (imageLinks) => {
  if (!imageLinks) return '';
  return (
    imageLinks.extraLarge ||
    imageLinks.large ||
    imageLinks.medium ||
    imageLinks.small ||
    imageLinks.thumbnail ||
    imageLinks.smallThumbnail ||
    ''
  );
};

const resolveIsbn = (industryIdentifiers = []) => {
  if (!Array.isArray(industryIdentifiers) || industryIdentifiers.length === 0) return 'N/A';
  const isbn13 = industryIdentifiers.find((x) => x?.type === 'ISBN_13')?.identifier;
  const isbn10 = industryIdentifiers.find((x) => x?.type === 'ISBN_10')?.identifier;
  const first = industryIdentifiers[0]?.identifier;
  return isbn13 || isbn10 || first || 'N/A';
};

const digitsToInt = (val) => {
  const n = parseInt(String(val ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const mapApiCategoryToType = (cats = []) => {
  const txt = String(cats?.[0] || '').toLowerCase();

  const rules = [
    { k: ['fiction', 'ficção'], v: 'Ficção' },
    { k: ['nonfiction', 'não-ficção', 'nao-ficcao'], v: 'Não-ficção' },
    { k: ['horror', 'terror'], v: 'Terror' },
    { k: ['romance', 'love'], v: 'Romance' },
    { k: ['fantasy', 'fantasia'], v: 'Fantasia' },
    { k: ['science fiction', 'sci-fi', 'ficção científica'], v: 'Ficção científica' },
    { k: ['mystery', 'mistério'], v: 'Mistério' },
    { k: ['thriller', 'suspense'], v: 'Suspense' },
    { k: ['adventure', 'aventura'], v: 'Aventura' },
    { k: ['biography', 'biografia'], v: 'Biografia' },
    { k: ['history', 'história'], v: 'História' },
    { k: ['self-help', 'autoajuda'], v: 'Autoajuda' },
    { k: ['children', 'infantil'], v: 'Infantil' },
    { k: ['manga', 'comic', 'hq'], v: 'HQ / Mangá' },
    { k: ['religion', 'religião'], v: 'Religião' },
    { k: ['business', 'negócios'], v: 'Negócios' },
    { k: ['technology', 'tecnologia'], v: 'Tecnologia' },
    { k: ['education', 'educação'], v: 'Educação' },
  ];

  for (const r of rules) {
    if (r.k.some((kk) => txt.includes(kk))) return r.v;
  }
  return '';
};

const decodeHtmlEntities = (input = '') => {
  const str = String(input);

  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };

  return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === '#') {
      const hex = code[1]?.toLowerCase() === 'x';
      const num = parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(num)) return m;
      try {
        return String.fromCodePoint(num);
      } catch {
        return m;
      }
    }
    return named[code] ?? m;
  });
};

const htmlToText = (html = '') => {
  let txt = String(html || '');
  txt = txt.replace(/<br\s*\/?>/gi, '\n');
  txt = txt.replace(/<\/p>/gi, '\n');
  txt = txt.replace(/<p[^>]*>/gi, '');
  txt = txt.replace(/<li[^>]*>/gi, '• ');
  txt = txt.replace(/<\/li>/gi, '\n');
  txt = txt.replace(/<\/?(ul|ol)[^>]*>/gi, '');
  txt = txt.replace(/<[^>]+>/g, '');
  txt = decodeHtmlEntities(txt);
  txt = txt.replace(/\u00a0/g, ' ');
  txt = txt.replace(/[ \t]+\n/g, '\n');
  txt = txt.replace(/\n{3,}/g, '\n\n');
  return txt.trim();
};

// ✅ NORMALIZADOR: aceita vários formatos e retorna {id, selfLink, volumeInfo}
const normalizeAnyBookPayloadToVolume = (payloadRaw) => {
  let payload = safeJsonParse(payloadRaw);
  if (!payload) return null;

  if (payload?.book) payload = payload.book;
  if (payload?.data) payload = payload.data;

  if (Array.isArray(payload?.items) && payload.items.length) {
    const first = payload.items.find((x) => x?.volumeInfo) || payload.items[0];
    payload = first;
  }

  if (Array.isArray(payload) && payload.length) {
    const first = payload.find((x) => x?.volumeInfo) || payload[0];
    payload = first;
  }

  const looksLikeVolumeInfo =
    payload?.title || payload?.authors || payload?.imageLinks || payload?.industryIdentifiers;

  if (!payload?.volumeInfo && looksLikeVolumeInfo) {
    payload = { id: null, selfLink: null, volumeInfo: payload };
  }

  if (!payload?.volumeInfo) return null;
  return payload;
};

// ✅ imagem com fallback + log
const normalizeCoverUrl = (u) => {
  let s = (u ?? '').toString().trim();
  if (!s) return '';
  if (s.startsWith('http://')) s = 'https://' + s.slice(7);
  return encodeURI(s);
};

const CoverImage = React.memo(({ uri, style, labelColor }) => {
  const [failed, setFailed] = useState(false);
  const normalized = useMemo(() => normalizeCoverUrl(uri), [uri]);

  useEffect(() => setFailed(false), [normalized]);

  if (!normalized || failed) {
    return (
      <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
        <Icon name="image-not-supported" size={34} color={labelColor} />
        <Text style={{ marginTop: 6, color: labelColor, fontWeight: '900' }}>Capa indisponível</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: normalized }}
      style={style}
      resizeMode="cover"
      onError={(e) => {
        setFailed(true);
        console.log('[AddBooks/CoverImage] FAIL:', normalized, e?.nativeEvent?.error);
      }}
    />
  );
});

export default function AddBooks() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // ✅ aceita vários nomes vindos da tela anterior
  const rawParam =
    route.params?.book ??
    route.params?.item ??
    route.params?.selectedBook ??
    route.params?.data ??
    null;

  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme?.dark;

  // ✅ capa responsiva
  const coverHeight = useMemo(() => {
    const h = Math.round(width * 1.25);
    return Math.max(180, Math.min(300, h));
  }, [width]);

  const styles = useMemo(
    () => makeStyles(theme, isDark, insets, coverHeight),
    [theme, isDark, insets.top, insets.bottom, coverHeight]
  );

  const { control, handleSubmit, setValue, getValues, reset } = useForm({
    defaultValues: { shelf: '', bookType: '' },
  });

  const [bookDetails, setBookDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [shelves, setShelves] = useState([]);
  const [shelvesLoading, setShelvesLoading] = useState(false);
  const [shelvesError, setShelvesError] = useState(null);

  const [shelfMode, setShelfMode] = useState('select'); // select | create
  const [selectedShelf, setSelectedShelf] = useState('');
  const [newShelfName, setNewShelfName] = useState('');

  const [selectedType, setSelectedType] = useState('');
  const [isOtherType, setIsOtherType] = useState(false);
  const [customType, setCustomType] = useState('');

  const [isPublic, setIsPublic] = useState(false);
  const [notifyFriends, setNotifyFriends] = useState(false);

  const [statusUi, setStatusUi] = useState('Não lido');
  const [rating, setRating] = useState(0);
  const [currentPage, setCurrentPage] = useState('');

  const [apiAverageRating, setApiAverageRating] = useState(null);
  const [apiRatingsCount, setApiRatingsCount] = useState(0);

  const [image, setImage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

  useEffect(() => {
    if (shelfMode !== 'select') return;
    if (!selectedShelf) return;
    const exists = shelves.some((s) => s === selectedShelf);
    if (!exists) setSelectedShelf('');
  }, [shelves, shelfMode, selectedShelf]);

  const goBackToSearchBooks = useCallback(() => {
    const current = navigation.getState?.();
    const currentNames = current?.routeNames || [];
    if (currentNames.includes('SearchBooks')) {
      navigation.navigate('SearchBooks');
      return;
    }

    const parent = navigation.getParent?.();
    const parentState = parent?.getState?.();
    const parentNames = parentState?.routeNames || [];
    if (parent && parentNames.includes('SearchBooks')) {
      parent.navigate('SearchBooks');
      return;
    }

    if (navigation.canGoBack?.()) navigation.goBack();
  }, [navigation]);

  useEffect(() => {
    try {
      const keys = Object.keys(route.params || {});
      console.log('[AddBooks] route.params keys:', keys);
      console.log('[AddBooks] rawParam type:', typeof rawParam);
      if (typeof rawParam === 'object') {
        console.log('[AddBooks] rawParam sample keys:', Object.keys(rawParam || {}).slice(0, 12));
      }
    } catch { }
  }, [rawParam, route.params]);

  useEffect(() => {
    const unsub = navigation.addListener('blur', () => {
      reset();
      setBookDetails(null);
      setLoadingDetails(false);

      setImage('');
      setShelves([]);
      setShelvesLoading(false);
      setShelvesError(null);

      setShelfMode('select');
      setSelectedShelf('');
      setNewShelfName('');

      setSelectedType('');
      setIsOtherType(false);
      setCustomType('');

      setIsPublic(false);
      setNotifyFriends(false);

      setStatusUi('Não lido');
      setRating(0);
      setCurrentPage('');

      setApiAverageRating(null);
      setApiRatingsCount(0);

      setIsSaving(false);
    });
    return unsub;
  }, [navigation, reset]);

  const handleSaveChanges = useCallback(async () => {
    try {
      if (!bookDetails?.volumeInfo) {
        Alert.alert('Atenção', 'Não foi possível carregar os dados do livro pela API.');
        return;
      }

      setIsSaving(true);

      const normStatusForApi = (ui) => {
        switch (ui) {
          case 'Lido':
            return 'lido';
          case 'Lendo':
            return 'lendo';
          default:
            return 'não lido';
        }
      };

      const vi = bookDetails?.volumeInfo || {};
      const title = String(vi.title || '').trim();
      const authors = Array.isArray(vi.authors) ? vi.authors.join(', ') : String(vi.authors || '').trim();
      const publisher = String(vi.publisher || '').trim();
      const publishedDate = String(vi.publishedDate || '').trim();
      const descriptionRaw = (vi.description ?? bookDetails?.searchInfo?.textSnippet ?? '').toString();
      const description = htmlToText(descriptionRaw);
      const pageCount = digitsToInt(vi.pageCount || 0);
      const categories = Array.isArray(vi.categories) ? vi.categories : [];
      const isbn = resolveIsbn(vi.industryIdentifiers || []);

      const deriveShelf = () => {
        const created = newShelfName.trim();
        if (shelfMode === 'create' && created) return created;
        if (selectedShelf) return selectedShelf;

        const fromForm = String(getValues('shelf') || '').trim();
        if (fromForm) return fromForm;

        const firstCategory = categories?.[0] ? String(categories[0]).trim() : '';
        if (firstCategory) return firstCategory;

        return 'Outros';
      };

      const deriveBookType = () => {
        if (selectedType === 'Outro') {
          const ct = customType.trim();
          return ct || 'Outro';
        }
        if (selectedType && selectedType !== 'Outro') return selectedType;

        const mapped = mapApiCategoryToType(categories);
        if (mapped) return mapped;

        const fromForm = String(getValues('bookType') || '').trim();
        if (fromForm) return fromForm;

        return 'Outro';
      };

      const shelf = deriveShelf();
      const bookType = deriveBookType();

      const provider =
        bookDetails?.openLibrary?.workPath || bookDetails?.openLibrary?.rawWork ? 'openlibrary' : 'google_books';

      const payloadBase = {
        title: title || 'Título Desconhecido',
        author: authors || 'Autor Desconhecido',
        isbn: isbn || 'N/A',
        publisher: publisher || 'Desconhecido',
        publishedDate: publishedDate || 'N/A',
        description: description || 'Sem descrição',
        image_url: image || '',
        page_count: pageCount > 0 ? pageCount : undefined,

        visibility: isPublic ? 'public' : 'private',
        status: normStatusForApi(statusUi),
        owner_id: userMongoId,

        prateleira: shelf,
        genre: bookType,

        api_average_rating: apiAverageRating ?? undefined,
        api_ratings_count: apiRatingsCount ?? undefined,

        source: {
          provider,
          volumeId: bookDetails?.id || null,
          selfLink: bookDetails?.selfLink || null,
          workPath: bookDetails?.openLibrary?.workPath || null,
        },
      };

      Object.keys(payloadBase).forEach((k) => payloadBase[k] === undefined && delete payloadBase[k]);

      const ratingNum = digitsToInt(rating);
      if (ratingNum >= 1) payloadBase.rating = ratingNum;

      const currentPageNum = digitsToInt(currentPage);
      if (statusUi === 'Lendo' && currentPageNum > 0) {
        payloadBase.currentPage = pageCount > 0 ? Math.min(currentPageNum, pageCount) : currentPageNum;
      }

      const res = await fetch(`${API_BASE_URL}/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBase),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => 'Erro ao cadastrar o livro');
        throw new Error(msg || 'Erro ao cadastrar o livro');
      }

      const created = await res.json();

      if (notifyFriends && created?._id) {
        try {
          await axios.post(`${API_BASE_URL}/notifications`, {
            messageType: 'bookAdded',
            recipient_id: 'allFriends',
            book_id: created._id,
            user_id: userMongoId,
            created_at: new Date().toISOString(),
          });
        } catch (err) {
          console.warn('Falha ao notificar amigos:', err?.response?.data || err?.message);
        }
      }

      Alert.alert('Sucesso', 'Livro cadastrado com sucesso!');
      navigation.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { newBookAdded: true } });
    } catch (e) {
      console.error(e);
      Alert.alert('Erro', 'Não foi possível cadastrar o livro.');
    } finally {
      setIsSaving(false);
    }
  }, [
    API_BASE_URL,
    apiAverageRating,
    apiRatingsCount,
    bookDetails,
    currentPage,
    customType,
    getValues,
    image,
    isPublic,
    newShelfName,
    navigation,
    notifyFriends,
    rating,
    selectedShelf,
    selectedType,
    shelfMode,
    statusUi,
    userMongoId,
  ]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        Alert.alert('Voltar', 'Deseja salvar as alterações antes de sair?', [
          { text: 'Não', style: 'cancel', onPress: () => navigation.goBack() },
          { text: 'Sim', onPress: handleSubmit(handleSaveChanges) },
        ]);
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [navigation, handleSubmit, handleSaveChanges])
  );

  // ✅ Carrega livro vindo da API (qualquer formato)
  useEffect(() => {
    let alive = true;

    const applyFromVolume = (vol) => {
      if (!alive || !vol?.volumeInfo) return;

      setBookDetails(vol);
      const vi = vol.volumeInfo;

      const thumb = normalizeHttps(pickBestThumbnail(vi.imageLinks));
      setImage(thumb);

      const cats = vi.categories || [];
      const mapped = mapApiCategoryToType(cats);
      if (mapped) {
        setSelectedType(mapped);
        setValue('bookType', mapped);
        setIsOtherType(false);
        setCustomType('');
      }

      const apiRatingRaw = vi.averageRating ?? vi.ratingsAverage ?? route.params?.apiRating ?? null;
      const apiCountRaw = vi.ratingsCount ?? route.params?.apiRatingsCount ?? 0;

      if (apiRatingRaw != null && !Number.isNaN(Number(apiRatingRaw))) {
        const avg = Number(apiRatingRaw);
        setApiAverageRating(avg);
        setApiRatingsCount(digitsToInt(apiCountRaw));

        const normalizedStars = clamp(Math.round(avg), 1, 5);
        setRating(normalizedStars);
      } else {
        setApiAverageRating(null);
        setApiRatingsCount(0);
      }
    };

    const fetchDetailIfPossible = async (vol) => {
      const selfLink = normalizeHttps(vol?.selfLink);
      const id = vol?.id;
      if (!selfLink && !id) return;

      try {
        setLoadingDetails(true);

        const url =
          selfLink ||
          `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(
            id
          )}?projection=full&fields=id,selfLink,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,averageRating,ratingsCount,industryIdentifiers,imageLinks,pageCount,categories,language)`;

        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        applyFromVolume(data);
      } catch {
        // ignore
      } finally {
        if (alive) setLoadingDetails(false);
      }
    };

    const normalized = normalizeAnyBookPayloadToVolume(rawParam);

    console.log('[AddBooks] normalized ok?', !!normalized);
    if (!normalized) {
      setBookDetails(null);
      setImage('');
      setApiAverageRating(null);
      setApiRatingsCount(0);
      return () => {
        alive = false;
      };
    }

    applyFromVolume(normalized);
    fetchDetailIfPossible(normalized);

    return () => {
      alive = false;
    };
  }, [rawParam, route.params?.apiRating, route.params?.apiRatingsCount, setValue]);

  // ✅ Prateleiras do backend (com logs + parse robusto + fallback UX)
  useEffect(() => {
    const normalizeShelf = (s) => String(s || '').trim().replace(/\s+/g, ' ');

    const pickList = (data) => {
      if (Array.isArray(data)) return data;
      if (Array.isArray(data?.shelves)) return data.shelves;
      if (Array.isArray(data?.data)) return data.data;
      if (Array.isArray(data?.result)) return data.result;
      return [];
    };

    const fetchShelves = async () => {
      if (!userMongoId) {
        console.warn('[AddBooks] userMongoId vazio → não buscou prateleiras');
        setShelves([]);
        return;
      }

      setShelvesLoading(true);
      setShelvesError(null);

      try {
        const url = `${API_BASE_URL}/books/${userMongoId}/shelves`;
        console.log('[AddBooks] fetchShelves:', url);

        const res = await fetch(url);
        const txt = await res.text();

        console.log('[AddBooks] shelves status:', res.status);
        if (!res.ok) {
          console.warn('[AddBooks] shelves body:', txt);
          setShelves([]);
          setShelvesError(`Erro ao carregar prateleiras (${res.status})`);
          return;
        }

        const data = safeJsonParse(txt);
        const list = pickList(data);

        const normalized = list
          .map(normalizeShelf)
          .filter(Boolean)
          .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
          .sort((a, b) => a.localeCompare(b, 'pt-BR'));

        console.log('[AddBooks] shelves count:', normalized.length);
        setShelves(normalized);

        // UX: se não tem nada, sugere criar
        if (normalized.length === 0) setShelfMode('create');
      } catch (e) {
        console.warn('[AddBooks] fetchShelves error:', e?.message || e);
        setShelves([]);
        setShelvesError('Falha ao carregar prateleiras');
      } finally {
        setShelvesLoading(false);
      }
    };

    fetchShelves();
  }, [userMongoId, API_BASE_URL]);

  const vi = bookDetails?.volumeInfo || {};
  const title = String(vi.title || '').trim();
  const authors = Array.isArray(vi.authors) ? vi.authors.join(', ') : String(vi.authors || '').trim();
  const publisher = String(vi.publisher || '').trim();
  const publishedDate = String(vi.publishedDate || '').trim();
  const descriptionRaw = (vi.description ?? bookDetails?.searchInfo?.textSnippet ?? '').toString();
  const description = htmlToText(descriptionRaw);
  const pageCount = digitsToInt(vi.pageCount || 0);
  const categories = Array.isArray(vi.categories) ? vi.categories : [];
  const isbn = resolveIsbn(vi.industryIdentifiers || []);

  const deriveShelf = () => {
    const created = newShelfName.trim();
    if (shelfMode === 'create' && created) return created;
    if (selectedShelf) return selectedShelf;

    const fromForm = String(getValues('shelf') || '').trim();
    if (fromForm) return fromForm;

    const firstCategory = categories?.[0] ? String(categories[0]).trim() : '';
    if (firstCategory) return firstCategory;

    return 'Outros';
  };

  const deriveBookType = () => {
    if (selectedType === 'Outro') {
      const ct = customType.trim();
      return ct || 'Outro';
    }
    if (selectedType && selectedType !== 'Outro') return selectedType;

    const mapped = mapApiCategoryToType(categories);
    if (mapped) return mapped;

    const fromForm = String(getValues('bookType') || '').trim();
    if (fromForm) return fromForm;

    return 'Outro';
  };

  const handleCreateShelfAndSelect = () => {
    const name = newShelfName.trim();
    if (!name) {
      Alert.alert('Atenção', 'Digite o nome da prateleira.');
      return;
    }

    // adiciona localmente p/ aparecer no Picker
    setShelves((prev) => {
      const arr = Array.isArray(prev) ? prev : [];
      const exists = arr.some((s) => String(s).toLowerCase() === name.toLowerCase());
      const next = exists ? arr : [...arr, name];
      return next.sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
    });

    setSelectedShelf(name);
    setValue('shelf', name);
    setShelfMode('select');
    Alert.alert('Pronto!', `Prateleira "${name}" selecionada.`);
  };

  const TypeChip = ({ label }) => {
    const active = selectedType === label;
    return (
      <TouchableOpacity
        onPress={() => {
          setSelectedType(label);
          setValue('bookType', label);

          const other = label === 'Outro';
          setIsOtherType(other);
          if (!other) setCustomType('');
        }}
        activeOpacity={0.85}
        style={[styles.pill, active && styles.pillSelected]}
      >
        <Icon
          name={active ? 'check-circle' : 'local-offer'}
          size={14}
          color={active ? styles.pillIconSelected.color : styles.pillIcon.color}
          style={styles.pillIcon}
        />
        <Text style={[styles.pillTxt, active && styles.pillTxtSelected]} numberOfLines={1}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Appbar */}
      <View style={styles.appbar}>
        <TouchableOpacity onPress={goBackToSearchBooks} style={styles.iconBtn}>
          <Icon name="arrow-back" size={24} color={styles.onPrimary.color} />
        </TouchableOpacity>

        <Text style={styles.appbarTitle} numberOfLines={1} ellipsizeMode="tail">
          Adicionar Livro
        </Text>

        <TouchableOpacity
          onPress={handleSubmit(handleSaveChanges)}
          style={[styles.iconBtn, styles.iconBtnRight]}
        >
          <Icon name="check" size={22} color={styles.onPrimary.color} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="always">
          {/* Card: capa + infos */}
          <View style={styles.card}>
            {loadingDetails ? (
              <View style={[styles.cover, styles.coverEmpty]}>
                <ActivityIndicator size="large" color={styles.secondary.color} />
                <Text style={[styles.smallMuted, { marginTop: 10 }]}>Carregando dados da API…</Text>
              </View>
            ) : (
              <CoverImage uri={image} style={styles.cover} labelColor={styles.label.color} />
            )}

            <Text style={styles.title} numberOfLines={2}>
              {title || 'Título indisponível na API'}
            </Text>

            <Text style={styles.subtitle} numberOfLines={1}>
              {authors || 'Autor indisponível na API'}
            </Text>

            <View style={styles.metaRow}>
              {!!publisher && (
                <View style={styles.metaChip}>
                  <Icon name="apartment" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt} numberOfLines={1}>
                    {publisher}
                  </Text>
                </View>
              )}

              {!!publishedDate && (
                <View style={styles.metaChip}>
                  <Icon name="event" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt}>{publishedDate}</Text>
                </View>
              )}

              <View style={styles.metaChip}>
                <Icon name="menu-book" size={14} color={styles.text.color} />
                <Text style={styles.metaChipTxt}>
                  {pageCount > 0 ? `${pageCount} págs` : 'Páginas: não informado'}
                </Text>
              </View>

              {!!isbn && isbn !== 'N/A' && (
                <View style={styles.metaChip}>
                  <Icon name="qr-code" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt} numberOfLines={1}>
                    {isbn}
                  </Text>
                </View>
              )}

              <View style={styles.metaChip}>
                <Icon name="star" size={14} color={styles.primary.color} />
                <Text style={styles.metaChipTxt}>
                  {apiAverageRating != null
                    ? `${apiAverageRating.toFixed(1)}${apiRatingsCount > 0 ? ` (${apiRatingsCount})` : ''}`
                    : 'Sem nota (API)'}
                </Text>
              </View>
            </View>

            <Text style={styles.smallMuted} numberOfLines={2}>
              Categorias (API): {categories?.length ? categories.join(', ') : 'não informado'}
            </Text>

            {description ? (
              <Text style={styles.desc} numberOfLines={8}>
                {description}
              </Text>
            ) : (
              <Text style={styles.desc}>Descrição não informada pela API.</Text>
            )}
          </View>

          {/* Tipo do livro */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Gênero do livro</Text>
              <TouchableOpacity onPress={() => Alert.alert('Tipo do livro', 'Você pode ajustar manualmente.')}>
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>Toque para selecionar</Text>

            <View style={styles.pillsWrap}>
              {BOOK_TYPES.map((t) => (
                <TypeChip key={t} label={t} />
              ))}
            </View>

            {isOtherType && (
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="Digite o tipo (ex.: Distopia)"
                value={customType}
                onChangeText={(txt) => {
                  setCustomType(txt);
                  setValue('bookType', txt);
                }}
                placeholderTextColor={styles.label.color}
              />
            )}
          </View>

          {/* Prateleira */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Prateleira</Text>
              <TouchableOpacity
                onPress={() => Alert.alert('Prateleira', 'Organize como quiser (Favoritos, 2025, etc).')}
              >
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>Onde este livro vai ficar?</Text>

            <View style={styles.segmented}>
              <TouchableOpacity
                style={[styles.segBtn, shelfMode === 'select' && styles.segBtnActive]}
                onPress={() => setShelfMode('select')}
                activeOpacity={0.85}
              >
                <Icon
                  name="library-books"
                  size={18}
                  color={shelfMode === 'select' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, shelfMode === 'select' && styles.segTxtActive]}>Escolher</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, shelfMode === 'create' && styles.segBtnActive]}
                onPress={() => setShelfMode('create')}
                activeOpacity={0.85}
              >
                <Icon
                  name="add-circle-outline"
                  size={18}
                  color={shelfMode === 'create' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, shelfMode === 'create' && styles.segTxtActive]}>Criar</Text>
              </TouchableOpacity>
            </View>

            {/* ✅ estados de carregamento/erro */}
            {shelvesLoading && (
              <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color={styles.secondary.color} />
                <Text style={styles.smallMuted}>Carregando prateleiras…</Text>
              </View>
            )}

            {!!shelvesError && (
              <Text style={[styles.smallMuted, { color: '#DC3545' }]}>{shelvesError}</Text>
            )}

            {!shelvesLoading && shelfMode === 'select' && shelves.length === 0 && (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.smallMuted}>Você ainda não tem prateleiras cadastradas.</Text>
                <TouchableOpacity
                  style={[styles.btn, styles.secondaryBtn]}
                  onPress={() => setShelfMode('create')}
                  activeOpacity={0.85}
                >
                  <Icon name="add" size={18} color={styles.text.color} />
                  <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>
                    Criar prateleira
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <Controller
              control={control}
              name="shelf"
              render={({ field: { onChange } }) => (
                <>
                  {shelfMode === 'select' ? (
                    <View style={styles.pickerWrap}>
                      <Picker
                        key={`shelf-${shelfMode}-${shelves.length}`} // ✅ força remontar quando lista muda
                        selectedValue={selectedShelf ?? ''}          // ✅ garante string
                        enabled={!shelvesLoading && shelves.length > 0}
                        mode={Platform.OS === 'android' ? 'dropdown' : undefined} // ✅ mais confiável que dialog em alguns devices
                        prompt="Selecione uma prateleira"
                        onValueChange={(val) => {
                          setSelectedShelf(val);
                          onChange(val);
                        }}
                        style={styles.pickerStyle}
                        dropdownIconColor={styles.text.color}
                      >
                        <Picker.Item label="Selecione uma prateleira" value="" />
                        {shelves.map((s) => (
                          <Picker.Item key={s} label={s} value={s} />
                        ))}
                      </Picker>

                    </View>
                  ) : (
                    <View style={{ marginTop: 10 }}>
                      <TextInput
                        style={styles.input}
                        placeholder="Nome da nova prateleira (ex.: Favoritos)"
                        value={newShelfName}
                        onChangeText={(txt) => {
                          setNewShelfName(txt);
                          onChange(txt);
                        }}
                        placeholderTextColor={styles.label.color}
                      />

                      <TouchableOpacity
                        style={[styles.btn, styles.secondaryBtn]}
                        onPress={handleCreateShelfAndSelect}
                        activeOpacity={0.85}
                      >
                        <Icon name="add" size={18} color={styles.text.color} />
                        <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>
                          Criar e selecionar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            />
          </View>

          {/* Opções */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Opções</Text>

            <Text style={styles.labelText}>Deixar visível?</Text>
            <View style={styles.radioRow}>
              <RadioButton
                value="public"
                status={isPublic ? 'checked' : 'unchecked'}
                onPress={() => setIsPublic(true)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>Público</Text>

              <View style={{ width: 18 }} />
              <RadioButton
                value="private"
                status={!isPublic ? 'checked' : 'unchecked'}
                onPress={() => setIsPublic(false)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>Privado</Text>
            </View>

            <Text style={[styles.labelText, { marginTop: 10 }]}>Notificar amigos?</Text>
            <View style={styles.radioRow}>
              <RadioButton
                value="yes"
                status={notifyFriends ? 'checked' : 'unchecked'}
                onPress={() => setNotifyFriends(true)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>Sim</Text>

              <View style={{ width: 18 }} />
              <RadioButton
                value="no"
                status={!notifyFriends ? 'checked' : 'unchecked'}
                onPress={() => setNotifyFriends(false)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>Não</Text>
            </View>
          </View>

          {/* Leitura + Avaliação */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Leitura</Text>

            <RadioButton.Group
              onValueChange={(val) => {
                setStatusUi(val);
                if (val === 'Não lido') setCurrentPage('');
              }}
              value={statusUi}
            >
              <View style={styles.radioRowWrap}>
                {['Lido', 'Lendo', 'Não lido'].map((opt) => (
                  <View key={opt} style={styles.radioItem}>
                    <RadioButton value={opt} color={styles.primary.color} uncheckedColor={styles.label.color} />
                    <Text style={styles.radioTxt}>{opt}</Text>
                  </View>
                ))}
              </View>
            </RadioButton.Group>

            {statusUi === 'Lendo' && (
              <TextInput
                style={[styles.input, { marginTop: 6 }]}
                placeholder="Página atual"
                keyboardType="numeric"
                value={currentPage}
                onChangeText={setCurrentPage}
                placeholderTextColor={styles.label.color}
              />
            )}

            <Text style={[styles.labelText, { marginTop: 10 }]}>Avaliação</Text>

            {apiAverageRating != null ? (
              <Text style={styles.smallMuted}>
                Avaliação Google: {apiAverageRating.toFixed(1)}
                {apiRatingsCount > 0 ? ` (${apiRatingsCount} avaliações)` : ''}
              </Text>
            ) : (
              <Text style={styles.smallMuted}>Avaliação Google: não informada</Text>
            )}

            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.8}>
                  <Icon
                    name={star <= rating ? 'star' : 'star-border'}
                    size={28}
                    color={star <= rating ? styles.primary.color : styles.border.color}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.btn, styles.primaryBtn]}
            onPress={handleSubmit(handleSaveChanges)}
            activeOpacity={0.9}
          >
            <Text style={styles.btnTxt}>Adicionar Livro</Text>
          </TouchableOpacity>

          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {isSaving && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={styles.secondary.color} />
            <Text style={{ marginTop: 8, color: styles.textSecondary.color, fontWeight: '700' }}>
              Salvando…
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ---------- Styles ----------
function makeStyles(theme, isDark, insets, coverHeight) {
  const t = theme || {};
  const bg = t.bg ?? (isDark ? '#0B1220' : '#F8F9FA');
  const card = t.card ?? '#FFFFFF';
  const border = t.border ?? '#E0E0E0';
  const text = t.text ?? '#2D3436';
  const textSecondary = t.textSecondary ?? '#636E72';
  const label = t.label ?? '#B2BEC3';
  const primary = t.primary ?? '#F3D00F';
  const secondary = t.secondary ?? '#4E8CFF';
  const onPrimary = '#111827';

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: bg },

    onPrimary: { color: onPrimary },
    primary: { color: primary },
    secondary: { color: secondary },
    text: { color: text },
    textSecondary: { color: textSecondary },
    label: { color: label },
    border: { color: border },

    // ✅ appbar com safe area
    appbar: {
      backgroundColor: primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: Math.max(10, (insets?.top ?? 0) + 6),
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
      gap: 10,
    },

    iconBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.05)',
    },
    iconBtnRight: { backgroundColor: '#FDE68A' },
    appbarTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '900', color: onPrimary },

    // ✅ scroll com padding bottom considerando safe area inferior
    scroll: { padding: 16, paddingBottom: 28 + (insets?.bottom ?? 0) },

    card: {
      backgroundColor: card,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: border,
      marginBottom: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    cover: {
      width: '100%',
      height: coverHeight,
      borderRadius: 12,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#EEE',
    },
    coverEmpty: { alignItems: 'center', justifyContent: 'center' },

    title: { marginTop: 10, fontSize: 18, fontWeight: '900', color: text },
    subtitle: { marginTop: 4, fontSize: 13, fontWeight: '700', color: textSecondary },

    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: bg,
      maxWidth: '100%',
      flexShrink: 1,
    },
    metaChipTxt: { fontSize: 12, fontWeight: '800', color: text, flexShrink: 1, minWidth: 0 },

    smallMuted: { marginTop: 10, color: textSecondary, fontSize: 12, fontWeight: '700' },
    desc: { marginTop: 8, color: textSecondary, lineHeight: 18 },

    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: { fontSize: 14, fontWeight: '900', color: text },

    pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: card,
      borderWidth: 1,
      borderColor: border,
      maxWidth: '100%',
    },
    pillSelected: { backgroundColor: primary, borderColor: '#F6E68B' },
    pillIcon: { color: '#6B7280' },
    pillIconSelected: { color: onPrimary },
    pillTxt: { color: text, fontWeight: '900', fontSize: 13, flexShrink: 1 },
    pillTxtSelected: { color: onPrimary },

    segmented: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
    segBtn: {
      flexGrow: 1,
      minWidth: 140,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: card,
    },
    segBtnActive: {
      borderColor: '#F6E68B',
      backgroundColor: isDark ? 'rgba(243,208,15,0.12)' : 'rgba(243,208,15,0.18)',
    },
    segTxt: { fontSize: 13, fontWeight: '900', color: textSecondary },
    segTxtActive: { color: text },

    pickerWrap: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: border,
      borderRadius: 12,
      backgroundColor: card,

      // ✅ evita cortar texto
      minHeight: 56,
      justifyContent: 'center',

      // mantém isso (Android precisa “visible” pra clicar bem)
      overflow: Platform.OS === 'ios' ? 'hidden' : 'visible',
    },

    pickerStyle: {
      color: text,
      width: '100%',

      // ✅ 48 costuma cortar em alguns devices
      height: Platform.OS === 'ios' ? 180 : 56,
      minHeight: Platform.OS === 'ios' ? 180 : 56,

      // ✅ opcional: dá um “tapinha” pra cima em certos aparelhos
      // transform: [{ translateY: Platform.OS === 'android' ? -1 : 0 }],
    },


    input: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: text,
      backgroundColor: card,
      fontWeight: '700',
    },

    labelText: { marginTop: 8, color: textSecondary, fontWeight: '800' },

    radioRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
    radioRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
    radioItem: { flexDirection: 'row', alignItems: 'center' },
    radioTxt: { color: text, fontWeight: '800' },

    stars: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },

    btn: {
      marginTop: 4,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: border,
      backgroundColor: card,
    },
    primaryBtn: { backgroundColor: primary, borderColor: '#F6E68B' },
    secondaryBtn: {
      marginTop: 10,
      backgroundColor: 'transparent',
      borderColor: border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnTxt: { fontWeight: '900', color: onPrimary },

    loadingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.25)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingCard: {
      backgroundColor: card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: border,
      width: 200,
      alignItems: 'center',
      elevation: 3,
    },
  });
}
