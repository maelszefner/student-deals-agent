import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Snatch" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#F5FDE0" />
        <link rel="manifest" href="./manifest.json" />
        <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
        <link rel="icon" type="image/png" href="./favicon.png" />
        <title>Snatch</title>

        <ScrollViewStyleReset />

        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                height: 100%;
                margin: 0;
                padding: 0;
                background-color: #F5FDE0;
                overscroll-behavior: none;
                -webkit-tap-highlight-color: transparent;
                -webkit-text-size-adjust: 100%;
              }
              #root {
                display: flex;
                height: 100%;
                width: 100%;
                background-color: #F5FDE0;
              }
              @media (min-width: 520px) {
                body {
                  background-color: #E8F3C8;
                }
                #root {
                  max-width: 440px;
                  margin: 0 auto;
                  box-shadow: 0 0 0 3px #070924;
                  overflow: hidden;
                }
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
