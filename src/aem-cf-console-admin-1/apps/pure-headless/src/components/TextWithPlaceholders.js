/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import { useEffect, useState } from 'react';
import { getPlaceholdersURL } from '../settings';

// Replaces {placeholders} in the text with the values of the placeholders service.
function TextWithPlaceholders({ children }) {
  const [text, setText] = useState(children);

  useEffect(() => {
    let cancelled = false;

    async function replacePlaceholders() {
      const values = await Promise.all(
        [...(children || '').matchAll(/{(.*?)}/g)].map(async ([, key]) => {
          try {
            const response = await fetch(`${getPlaceholdersURL()}/values?placeholder=${key}`);
            if (!response.ok) throw new Error('Placeholder service failure');
            return { key, value: (await response.json()).data };
          } catch (err) {
            console.error(`Failed to fetch value for placeholder "${key}": ${err.message}`);
            return { key, value: key };
          }
        })
      );
      if (cancelled) return;
      setText(values.reduce((result, { key, value }) => result.replace(`{${key}}`, value), children || ''));
    }

    replacePlaceholders();
    return () => { cancelled = true; };
  }, [children]);

  return text;
}

export default TextWithPlaceholders;
