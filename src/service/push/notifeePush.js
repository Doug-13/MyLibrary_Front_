import notifee, { AndroidImportance, AndroidStyle } from '@notifee/react-native';

let channelIdPromise;

async function ensureChannel() {
  if (!channelIdPromise) {
    channelIdPromise = notifee.createChannel({
      id: 'bibliotech',
      name: 'Bibliotech',
      importance: AndroidImportance.HIGH,
    });
  }
  return channelIdPromise;
}

export async function displayRemoteMessage(remoteMessage) {
  const data = remoteMessage?.data || {};

  const title = data.title || 'Bibliotech';
  const body = data.body || 'Você tem uma nova notificação';

  const senderPhotoUrl = data.senderPhotoUrl || '';
  const bookCoverUrl = data.bookCoverUrl || '';

  const channelId = await ensureChannel();

  const android = {
    channelId,
    smallIcon: 'ic_stat_bibliotech', // ✅ vamos criar esse drawable
    color: '#F3D00F',
    pressAction: { id: 'default' },
    // agrupar por tipo (opcional)
    groupId: data.messageType?.startsWith('loan') || data.messageType === 'returnReminder' ? 'loans' : 'social',
    largeIcon: senderPhotoUrl || undefined,
  };

  // Se tiver capa do livro, usa BigPicture
  if (bookCoverUrl) {
    android.style = {
      type: AndroidStyle.BIGPICTURE,
      picture: bookCoverUrl,
    };
  }

  await notifee.displayNotification({
    title,
    body,
    data, // mantém tudo pra navegação depois
    android,
  });
}
