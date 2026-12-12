import notifee, { AndroidImportance, AndroidStyle } from '@notifee/react-native';

let channelPromise;

async function getChannelId() {
  if (!channelPromise) {
    channelPromise = notifee.createChannel({
      id: 'bibliotech',
      name: 'Bibliotech',
      importance: AndroidImportance.HIGH,
      vibration: true,
      lights: true,
    });
  }
  return channelPromise;
}

// helper: garante string
function s(v, fallback = '') {
  if (v === null || v === undefined) return fallback;
  return String(v);
}

// helper: valida url http(s) simples
function isHttpUrl(url) {
  if (!url) return false;
  return /^https?:\/\/.+/i.test(url);
}

export async function displayRemoteMessage(remoteMessage) {
  const data = remoteMessage?.data || {};

  // ✅ DATA-ONLY (recomendado)
  const title = s(data.title, 'Bibliotech');
  const body = s(data.body, 'Você tem uma nova notificação');

  const senderPhotoUrl = s(data.senderPhotoUrl, '');
  const bookCoverUrl = s(data.bookCoverUrl, '');

  const channelId = await getChannelId();

  // id estável (evita duplicar)
  const notifId = s(data.notificationId, s(remoteMessage?.messageId, String(Date.now())));

  // base android
  const android = {
    channelId,
    // ✅ seu ícone deve existir em:
    // android/app/src/main/res/drawable/ic_stat_bibliotech.png (ou .xml)
    smallIcon: 'ic_stat_bibliotech',
    color: '#F3D00F',
    pressAction: { id: 'default' },
  };

  const hasSenderPhoto = isHttpUrl(senderPhotoUrl);
  const hasBookCover = isHttpUrl(bookCoverUrl);

  // ✅ Se tiver capa do livro -> BIG_PICTURE
  if (hasBookCover) {
    android.style = { type: AndroidStyle.BIGPICTURE, picture: bookCoverUrl };
    if (hasSenderPhoto) android.largeIcon = senderPhotoUrl;
  } else if (hasSenderPhoto) {
    // ✅ Senão, usa a foto do usuário como ícone grande
    android.largeIcon = senderPhotoUrl;
  }

  await notifee.displayNotification({
    id: notifId,
    title,
    body,
    data: {
      // navegação / contexto interno
      screen: s(data.screen, 'Notifications'),
      screenId: s(data.screenId, ''),
      notificationId: s(data.notificationId, ''),
      messageType: s(data.messageType, ''),
      recipient_id: s(data.recipient_id, ''),
      user_id: s(data.user_id, ''),
      book_id: s(data.book_id, ''),
    },
    android,
  });
}
