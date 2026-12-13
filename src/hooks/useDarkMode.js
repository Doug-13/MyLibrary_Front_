// hooks/useDarkMode.js
// Retorna true quando o tema efetivo é escuro (já considera 'system').
// O ThemeContext acompanha as mudanças do sistema, então este hook também.
import { useContext } from 'react';
import { ThemeContext } from '../../context/ThemeContext';

export function useDarkMode() {
  const { isDark } = useContext(ThemeContext);
  return !!isDark;
}

export default useDarkMode;
