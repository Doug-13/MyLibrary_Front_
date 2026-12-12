import { t } from '../i18n';

const APP_CONFIG = {
  APP_NAME: 'Bibliotech',
  APP_VERSION: '2026.15.03.19',
  APP_BUILD: '1',
  APP_LINK: 'https://play.google.com/store/apps/details?id=com.doug.MyLibrary&hl=pt_BR',
  APP_LOGO: require('../../assets/logo_Preto.png'),

  // Getters: os textos saem no idioma atual do app.
  SHARE: {
    get INVITE_TITLE() { return t('Convite para o Bibliotech'); },
    get INVITE_TEXT() {
      return t('📚 Estou usando o Bibliotech para organizar meus livros e participar de desafios de leitura com amigos.');
    },
    get INVITE_SUBTEXT() { return t('Vem conhecer o app e participar também!'); },
    get INVITE_CARD_TITLE() { return t('Vem participar do Bibliotech 📚'); },
    get INVITE_CARD_DESCRIPTION() {
      return t('Organize seus livros, participe de desafios de leitura e acompanhe o progresso com seus amigos.');
    },
    get INVITE_CARD_FOOTER() { return t('Convide seus amigos e leia junto'); },
    get INVITE_CARD_TAG() { return t('Sua biblioteca pessoal para organizar, compartilhar e descobrir livros'); },
  },
};

export default APP_CONFIG;

export const APP_NAME = APP_CONFIG.APP_NAME;
export const APP_VERSION = APP_CONFIG.APP_VERSION;
export const APP_BUILD = APP_CONFIG.APP_BUILD;
export const APP_LINK = APP_CONFIG.APP_LINK;
export const APP_LOGO = APP_CONFIG.APP_LOGO;
export const SHARE_CONFIG = APP_CONFIG.SHARE;