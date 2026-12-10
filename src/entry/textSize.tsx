import { createContext, useContext } from 'react';
import { FONT_SIZE } from './settings';

/** Base font size in sp for Mom's chosen text size. */
export const FontSizeContext = createContext<number>(FONT_SIZE.medium);
export const useFontSize = () => useContext(FontSizeContext);
