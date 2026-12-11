import React, {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    FlatList,
    Image,
    Modal,
    Pressable,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/Ionicons';
import MIcon from 'react-native-vector-icons/MaterialIcons';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { API_BASE_URL } from '../../../config/api.js';

// ─────────────────────────────────────────────────────────────────────────────
// CommunityPendingRequests — tela completa navegável via
//   navigation.navigate('CommunityPendingRequests', { communityId, communityName })
// ─────────────────────────────────────────────────────────────────────────────
export default function CommunityPendingRequests() {
    const navigation = useNavigation();
    const route = useRoute();
    const { communityId, communityName } = route.params || {};

    const { theme } = useContext(ThemeContext);
    const { userToken, userMongoId } = useContext(AuthContext);
    const isDarkMode = useDarkMode();

    const onPrimary = '#2D3436';
    const headerBorder = isDarkMode ? '#3A3208' : '#F6E68B';

    const ui = useMemo(() => ({
        cardBg:        isDarkMode ? '#1E1E1E' : '#FFFFFF',
        cardBorder:    isDarkMode ? '#2E2E2E' : '#EBEBEB',
        avatarFallBg:  isDarkMode ? '#333'    : '#E8E8E8',
        pendingBadgeBg:isDarkMode ? '#2C2200' : '#FFF8E1',
        pendingBadgeFg:isDarkMode ? '#FFD54F' : '#F57F17',
        emptyBg:       isDarkMode ? '#1A1A1A' : '#F8F9FA',
        emptyBorder:   isDarkMode ? '#2E2E2E' : '#E9ECEF',
        modalBg:       isDarkMode ? '#1E1E1E' : '#FFFFFF',
        modalHandle:   isDarkMode ? '#444'    : '#DDD',
        answerBg:      isDarkMode ? '#252525' : '#F8F9FA',
        answerBorder:  isDarkMode ? '#333'    : '#E5E7EB',
        answerNumBg:   isDarkMode ? '#333'    : '#E8EDF5',
        answerNumFg:   isDarkMode ? '#AAC4FF' : '#1A56DB',
        divider:       isDarkMode ? '#2A2A2A' : '#F0F0F0',
        approveBtn: '#16A34A',
        rejectBtn:  '#DC2626',
    }), [isDarkMode]);

    const [requests, setRequests]     = useState([]);
    const [loading, setLoading]       = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [actionPending, setActionPending] = useState({});
    const [selectedReq, setSelectedReq]     = useState(null);
    const [detailVisible, setDetailVisible] = useState(false);

    const slideAnim = useRef(new Animated.Value(400)).current;

    const openModal = req => {
        setSelectedReq(req);
        setDetailVisible(true);
        Animated.spring(slideAnim, {
            toValue: 0,
            useNativeDriver: true,
            tension: 80,
            friction: 12,
        }).start();
    };

    const closeModal = () => {
        Animated.timing(slideAnim, {
            toValue: 400,
            duration: 220,
            useNativeDriver: true,
        }).start(() => {
            setDetailVisible(false);
            setSelectedReq(null);
        });
    };

    // ── Fetch ─────────────────────────────────────────────────────────────────
    // ROTA CORRETA: GET /communities/:id/requests/pending?userId=...
    const fetchRequests = useCallback(async () => {
        try {
            const res = await axios.get(
                `${API_BASE_URL}/communities/${communityId}/requests/pending`,
                {
                    headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined,
                    params: { userId: userMongoId },
                },
            );
            const raw  = res?.data;
            const data = Array.isArray(raw) ? raw
                       : Array.isArray(raw?.data) ? raw.data
                       : Array.isArray(raw?.requests) ? raw.requests
                       : [];
            setRequests(data);
        } catch (err) {
            console.error('[PendingRequests] fetch:', err?.response?.data || err?.message);
            setRequests([]);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [communityId, userMongoId, userToken]);

    useEffect(() => {
        if (communityId) fetchRequests();
    }, [communityId, fetchRequests]);

    // ── Aprovar / Rejeitar ────────────────────────────────────────────────────
    // ROTA CORRETA: PATCH /communities/:id/requests/:requestId/review
    //   body: { status: 'approved' | 'rejected', userId }
    const handleAction = useCallback((requestId, action) => {
        const isApprove = action === 'approve';
        const label = isApprove ? 'aprovar' : 'rejeitar';

        Alert.alert(
            isApprove ? 'Aprovar solicitação' : 'Rejeitar solicitação',
            `Deseja ${label} a entrada deste usuário?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: isApprove ? 'Aprovar' : 'Rejeitar',
                    style: isApprove ? 'default' : 'destructive',
                    onPress: async () => {
                        try {
                            setActionPending(p => ({ ...p, [requestId]: action }));

                            await axios.patch(
                                `${API_BASE_URL}/communities/${communityId}/requests/${requestId}/review`,
                                {
                                    status: isApprove ? 'approved' : 'rejected',
                                    userId: userMongoId,
                                },
                                {
                                    headers: userToken
                                        ? { Authorization: `Bearer ${userToken}` }
                                        : undefined,
                                },
                            );

                            setRequests(prev => {
                                const next = prev.filter(r => String(r._id) !== String(requestId));
                                return next;
                            });

                            if (String(selectedReq?._id) === String(requestId)) {
                                closeModal();
                            }
                        } catch (err) {
                            Alert.alert(
                                'Erro',
                                err?.response?.data?.message ||
                                    `Não foi possível ${label} a solicitação.`,
                            );
                        } finally {
                            setActionPending(p => ({ ...p, [requestId]: undefined }));
                        }
                    },
                },
            ],
        );
    }, [communityId, selectedReq, userMongoId, userToken]);

    // ── Helpers ───────────────────────────────────────────────────────────────
    const userName  = u => u?.nome_completo || u?.fullName || u?.name || u?.username || 'Usuário';
    const userSub   = u => u?.username ? `@${u.username}` : u?.email || '';
    const userPhoto = u => u?.foto_perfil || u?.photoUrl || u?.photoURL || u?.avatar || null;
    const initials  = u => {
        const n = userName(u);
        return n.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase()).join('');
    };

    // ── Render card ───────────────────────────────────────────────────────────
    const renderCard = ({ item: req }) => {
        const user    = req?.userId || req?.user || {};
        const answers = Array.isArray(req?.answers) ? req.answers : [];
        const hasAns  = answers.some(a => (typeof a === 'string' ? a : a?.answer)?.trim());
        const isActing = !!actionPending[req._id];
        const photo   = userPhoto(user);

        return (
            <TouchableOpacity
                style={[styles.card, { backgroundColor: ui.cardBg, borderColor: ui.cardBorder }]}
                activeOpacity={0.86}
                onPress={() => openModal(req)}
                disabled={isActing}
            >
                {/* Avatar + info */}
                <View style={styles.cardHeader}>
                    {photo ? (
                        <Image source={{ uri: photo }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatarFallback, { backgroundColor: ui.avatarFallBg }]}>
                            <Text style={[styles.avatarText, { color: theme.text }]}>{initials(user)}</Text>
                        </View>
                    )}
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={1}>
                            {userName(user)}
                        </Text>
                        {userSub(user) ? (
                            <Text style={[styles.cardSub, { color: theme.textSecondary }]} numberOfLines={1}>
                                {userSub(user)}
                            </Text>
                        ) : null}
                    </View>
                    <View style={[styles.pendingBadge, { backgroundColor: ui.pendingBadgeBg }]}>
                        <Text style={[styles.pendingBadgeText, { color: ui.pendingBadgeFg }]}>Pendente</Text>
                    </View>
                </View>

                {/* Preview de respostas */}
                <View style={[styles.answerPreview, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                    <Icon
                        name={hasAns ? 'chatbubble-ellipses-outline' : 'remove-circle-outline'}
                        size={13}
                        color={theme.textSecondary}
                    />
                    <Text style={[styles.answerPreviewText, { color: theme.textSecondary }]} numberOfLines={1}>
                        {hasAns
                            ? `${answers.length} resposta${answers.length !== 1 ? 's' : ''} enviada${answers.length !== 1 ? 's' : ''}`
                            : 'Sem respostas'}
                    </Text>
                </View>

                {/* Botões rápidos */}
                <View style={styles.cardActions}>
                    <TouchableOpacity
                        style={[styles.actionBtn, { borderWidth: 1.5, borderColor: ui.rejectBtn }]}
                        onPress={() => handleAction(String(req._id), 'reject')}
                        disabled={isActing}
                    >
                        {isActing && actionPending[req._id] === 'reject' ? (
                            <ActivityIndicator size={14} color={ui.rejectBtn} />
                        ) : (
                            <>
                                <Icon name="close-circle-outline" size={16} color={ui.rejectBtn} />
                                <Text style={[styles.actionBtnText, { color: ui.rejectBtn }]}>Rejeitar</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: ui.approveBtn }]}
                        onPress={() => handleAction(String(req._id), 'approve')}
                        disabled={isActing}
                    >
                        {isActing && actionPending[req._id] === 'approve' ? (
                            <ActivityIndicator size={14} color="#FFF" />
                        ) : (
                            <>
                                <Icon name="checkmark-circle-outline" size={16} color="#FFF" />
                                <Text style={[styles.actionBtnText, { color: '#FFF' }]}>Aprovar</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    // ── Lista vazia ───────────────────────────────────────────────────────────
    const ListEmpty = () => (
        <View style={[styles.emptyBox, { backgroundColor: ui.emptyBg, borderColor: ui.emptyBorder }]}>
            <Icon name="checkmark-done-circle-outline" size={44} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nenhuma solicitação</Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Todos os pedidos de entrada já foram revisados ou não há solicitações pendentes.
            </Text>
        </View>
    );

    // ── Modal de detalhe (bottom sheet) ──────────────────────────────────────
    const renderDetail = () => {
        if (!selectedReq) return null;
        const user    = selectedReq?.userId || selectedReq?.user || {};
        const answers = Array.isArray(selectedReq?.answers) ? selectedReq.answers : [];
        const photo   = userPhoto(user);
        const isActing = !!actionPending[selectedReq._id];

        return (
            <Modal visible={detailVisible} transparent animationType="none" onRequestClose={closeModal}>
                <Pressable style={styles.overlay} onPress={closeModal}>
                    <Animated.View
                        style={[
                            styles.modalSheet,
                            { backgroundColor: ui.modalBg, transform: [{ translateY: slideAnim }] },
                        ]}
                        onStartShouldSetResponder={() => true}
                    >
                        {/* Handle */}
                        <View style={[styles.modalHandle, { backgroundColor: ui.modalHandle }]} />

                        {/* Cabeçalho */}
                        <View style={styles.modalHead}>
                            <View style={styles.modalHeadLeft}>
                                {photo ? (
                                    <Image source={{ uri: photo }} style={styles.modalAvatar} />
                                ) : (
                                    <View style={[styles.modalAvatarFallback, { backgroundColor: ui.avatarFallBg }]}>
                                        <Text style={[styles.modalAvatarText, { color: theme.text }]}>{initials(user)}</Text>
                                    </View>
                                )}
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalUserName, { color: theme.text }]} numberOfLines={1}>
                                        {userName(user)}
                                    </Text>
                                    {userSub(user) ? (
                                        <Text style={[styles.modalUserSub, { color: theme.textSecondary }]} numberOfLines={1}>
                                            {userSub(user)}
                                        </Text>
                                    ) : null}
                                </View>
                            </View>
                            <TouchableOpacity style={[styles.closeBtn, { backgroundColor: ui.answerBg }]} onPress={closeModal}>
                                <Icon name="close" size={18} color={theme.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        {/* Divisor */}
                        <View style={[styles.divider, { backgroundColor: ui.divider }]} />

                        {/* Respostas */}
                        <Text style={[styles.sectionLabel, { color: theme.text }]}>Respostas do usuário</Text>

                        <ScrollView style={styles.answersScroll} showsVerticalScrollIndicator={false}>
                            {answers.length === 0 ? (
                                <View style={[styles.noAnswers, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                                    <Icon name="chatbubble-ellipses-outline" size={28} color={theme.textSecondary} />
                                    <Text style={[styles.noAnswersText, { color: theme.textSecondary }]}>
                                        Este usuário não respondeu nenhuma pergunta de ingresso.
                                    </Text>
                                </View>
                            ) : (
                                answers.map((item, i) => {
                                    const question = typeof item === 'string' ? null : item?.question;
                                    const answer   = typeof item === 'string' ? item : item?.answer;
                                    return (
                                        <View key={i} style={[styles.answerItem, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                                            <View style={styles.answerQuestionRow}>
                                                <View style={[styles.answerNum, { backgroundColor: ui.answerNumBg }]}>
                                                    <Text style={[styles.answerNumText, { color: ui.answerNumFg }]}>{i + 1}</Text>
                                                </View>
                                                <Text style={[styles.answerQuestion, { color: question ? theme.text : theme.textSecondary }]}>
                                                    {question || `Resposta ${i + 1}`}
                                                </Text>
                                            </View>
                                            <Text style={[styles.answerText, { color: theme.text }]}>
                                                {String(answer || '').trim() || '—'}
                                            </Text>
                                        </View>
                                    );
                                })
                            )}
                        </ScrollView>

                        {/* Ações */}
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalActionBtn, { borderColor: ui.rejectBtn, borderWidth: 1.5 }]}
                                onPress={() => handleAction(String(selectedReq._id), 'reject')}
                                disabled={isActing}
                            >
                                {isActing && actionPending[selectedReq._id] === 'reject' ? (
                                    <ActivityIndicator size={16} color={ui.rejectBtn} />
                                ) : (
                                    <>
                                        <Icon name="close-circle" size={18} color={ui.rejectBtn} />
                                        <Text style={[styles.modalActionText, { color: ui.rejectBtn }]}>Rejeitar</Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.modalActionBtn, { backgroundColor: ui.approveBtn }]}
                                onPress={() => handleAction(String(selectedReq._id), 'approve')}
                                disabled={isActing}
                            >
                                {isActing && actionPending[selectedReq._id] === 'approve' ? (
                                    <ActivityIndicator size={16} color="#FFF" />
                                ) : (
                                    <>
                                        <Icon name="checkmark-circle" size={18} color="#FFF" />
                                        <Text style={[styles.modalActionText, { color: '#FFF' }]}>Aprovar acesso</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                </Pressable>
            </Modal>
        );
    };

    // ── Loading ───────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
                <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
                <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
                    <View style={styles.headerRow}>
                        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                            <MIcon name="chevron-left" size={26} color={onPrimary} />
                        </TouchableOpacity>
                        <Text style={[styles.headerTitle, { color: onPrimary }]}>Solicitações pendentes</Text>
                        <View style={styles.iconBtn} />
                    </View>
                </View>
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={theme.primary} />
                    <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Carregando solicitações…</Text>
                </View>
            </SafeAreaView>
        );
    }

    // ── Render principal ──────────────────────────────────────────────────────
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
            <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
                <View style={styles.headerRow}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                        <MIcon name="chevron-left" size={26} color={onPrimary} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: onPrimary }]}>Solicitações pendentes</Text>
                    <View style={styles.iconBtn} />
                </View>
            </View>

            {/* Cabeçalho da lista */}
            <View style={[styles.listHeader, { borderBottomColor: ui.divider }]}>
                <View style={styles.listHeaderLeft}>
                    <Icon name="mail" size={18} color={theme.primary} />
                    <Text style={[styles.listHeaderTitle, { color: theme.text }]}>
                        {communityName || 'Comunidade'}
                    </Text>
                </View>
                <View style={[styles.countBadge, { backgroundColor: ui.pendingBadgeBg }]}>
                    <Text style={[styles.countBadgeText, { color: ui.pendingBadgeFg }]}>{requests.length}</Text>
                </View>
            </View>

            <FlatList
                data={requests}
                keyExtractor={item => String(item._id)}
                renderItem={renderCard}
                ListEmptyComponent={<ListEmpty />}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); fetchRequests(); }}
                        tintColor={theme.primary}
                    />
                }
                ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            />

            {renderDetail()}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea:   { flex: 1 },
    center:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
    loadingText:{ fontSize: 13 },

    header:     { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    headerRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', marginHorizontal: 8 },
    iconBtn:    { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

    listHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    listHeaderLeft:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
    listHeaderTitle: { fontSize: 14, fontWeight: '700' },
    countBadge:      { minWidth: 28, height: 24, borderRadius: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
    countBadgeText:  { fontSize: 12, fontWeight: '800' },

    list: { padding: 12, paddingBottom: 40 },

    card: {
        borderRadius: 16,
        borderWidth: 1,
        padding: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 2,
    },
    cardHeader:       { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
    avatar:           { width: 44, height: 44, borderRadius: 22 },
    avatarFallback:   { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    avatarText:       { fontSize: 16, fontWeight: '800' },
    cardName:         { fontSize: 15, fontWeight: '700', marginBottom: 2 },
    cardSub:          { fontSize: 12 },
    pendingBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    pendingBadgeText: { fontSize: 11, fontWeight: '700' },

    answerPreview:     { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 12 },
    answerPreviewText: { fontSize: 12 },

    cardActions:   { flexDirection: 'row', gap: 10 },
    actionBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, paddingVertical: 10 },
    actionBtnText: { fontSize: 13, fontWeight: '700' },

    emptyBox:   { borderRadius: 18, borderWidth: 1, padding: 32, alignItems: 'center', gap: 10, marginTop: 16 },
    emptyTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptySub:   { fontSize: 13, lineHeight: 20, textAlign: 'center' },

    // Modal
    overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 32, maxHeight: '88%' },
    modalHandle:{ alignSelf: 'center', width: 48, height: 5, borderRadius: 999, marginBottom: 18 },
    modalHead:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    modalHeadLeft:        { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    modalAvatar:          { width: 50, height: 50, borderRadius: 25 },
    modalAvatarFallback:  { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
    modalAvatarText:      { fontSize: 17, fontWeight: '800' },
    modalUserName:        { fontSize: 16, fontWeight: '700', marginBottom: 2 },
    modalUserSub:         { fontSize: 13 },
    closeBtn:             { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    divider:              { height: StyleSheet.hairlineWidth, marginBottom: 16 },
    sectionLabel:         { fontSize: 14, fontWeight: '800', marginBottom: 12 },
    answersScroll:        { maxHeight: 320, marginBottom: 20 },
    noAnswers:            { borderRadius: 14, borderWidth: 1, padding: 20, alignItems: 'center', gap: 10 },
    noAnswersText:        { fontSize: 13, lineHeight: 20, textAlign: 'center' },
    answerItem:           { borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 8 },
    answerQuestionRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
    answerNum:            { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    answerNumText:        { fontSize: 11, fontWeight: '800' },
    answerQuestion:       { flex: 1, fontSize: 12, fontWeight: '700', lineHeight: 18 },
    answerText:           { fontSize: 14, lineHeight: 21, paddingLeft: 30 },
    modalActions:         { flexDirection: 'row', gap: 12 },
    modalActionBtn:       { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 14 },
    modalActionText:      { fontSize: 14, fontWeight: '800' },
});