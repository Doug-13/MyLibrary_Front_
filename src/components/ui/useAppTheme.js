// Atalho para o padrão de design: cores do tema atual + medidas fixas.
import { useContext } from 'react';
import { ThemeContext } from '../../../context/ThemeContext';
import { spacing, radius, typography, shadow, touch } from '../../pages/Theme';

export default function useAppTheme() {
  const { theme, isDark } = useContext(ThemeContext);
  return { theme, isDark: !!isDark, spacing, radius, typography, shadow, touch };
}
