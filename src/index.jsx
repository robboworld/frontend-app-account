import 'core-js/stable';
import 'regenerator-runtime/runtime';

import 'formdata-polyfill';
import { AppProvider } from '@edx/frontend-platform/react';
import {
  subscribe, initialize, APP_INIT_ERROR, APP_READY, mergeConfig, getConfig,
} from '@edx/frontend-platform';
import { getLocale } from '@edx/frontend-platform/i18n';
import React, { StrictMode } from 'react';
// eslint-disable-next-line import/no-unresolved
import { createRoot } from 'react-dom/client';
import { Route, Routes, Outlet } from 'react-router-dom';

import configureStore from './data/configureStore';
import AccountSettingsPage, { NotFoundPage } from './account-settings';
import IdVerificationPageSlot from './plugin-slots/IdVerificationPageSlot';
import { NotificationsPage } from './notifications-feed';
import messages from './i18n';
import {
  initRobboErrors, RobboErrorBoundary, RobboErrorPage, robboErrorsMiddleware,
} from './robbo-errors';
import { RobboFooter, RobboHeader } from './robbo-layout';

import './index.scss';
import Head from './head/Head';

// Tutor serves this app at PUBLIC_PATH `/account/`. `/account` (no slash) does not match basename — React renders nothing.
if (typeof window !== 'undefined' && window.location.pathname === '/account') {
  window.location.replace(`${window.location.origin}/account/${window.location.search}${window.location.hash}`);
}

const initYandexMetrika = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const cfg = getConfig();
  if (!cfg.ENABLE_YANDEX_METRIKA || cfg.YANDEX_METRIKA_COUNTER_ID == null || cfg.YANDEX_METRIKA_COUNTER_ID === '') {
    return;
  }
  const counterId = Number(cfg.YANDEX_METRIKA_COUNTER_ID);
  if (!Number.isFinite(counterId) || counterId <= 0) {
    return;
  }
  const src = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
  const alreadyLoaded = Array.from(document.scripts || []).some(
    (scriptEl) => scriptEl.src === src || scriptEl.src.indexOf('https://mc.yandex.ru/metrika/tag.js') === 0,
  );
  if (!alreadyLoaded) {
    const scriptEl = document.createElement('script');
    scriptEl.async = true;
    scriptEl.src = src;
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(scriptEl, firstScript);
    } else {
      document.head.appendChild(scriptEl);
    }
  }
  window.ym = window.ym || function ymShim() { (window.ym.a = window.ym.a || []).push(arguments); };
  window.ym.l = 1 * new Date();
  window.ym(counterId, 'init', {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: window.location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });
};

// Robbo: human-readable errors with a code and number (src/robbo-errors).
initRobboErrors({ app: 'account' });

const rootNode = createRoot(document.getElementById('root'));
subscribe(APP_READY, () => {
  // index.html ships lang="en-us"; screen readers and browser translation need the real UI language.
  document.documentElement.lang = getLocale();
  initYandexMetrika();
  rootNode.render(
    <StrictMode>
      <AppProvider store={configureStore()}>
        <RobboErrorBoundary>
          <Head />
          <Routes>
            <Route element={(
              <div className="robbo-layout-page">
                <RobboHeader collapseNavIntoUserMenuOnNarrow />
                <main className="flex-grow-1" id="main">
                  <Outlet />
                </main>
                <RobboFooter />
              </div>
          )}
            >
              <Route
                path="/id-verification/*"
                element={<IdVerificationPageSlot />}
              />
              <Route index element={<AccountSettingsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/notfound" element={<NotFoundPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </RobboErrorBoundary>
      </AppProvider>
    </StrictMode>,
  );
});

// PubSub calls back with (topic, data): the error is the second argument.
subscribe(APP_INIT_ERROR, (message, error) => {
  rootNode.render(<RobboErrorPage error={error} startup />);
});

initialize({
  authMiddleware: [robboErrorsMiddleware],
  messages,
  requireAuthenticatedUser: true,
  hydrateAuthenticatedUser: true,
  handlers: {
    config: () => {
      mergeConfig({
        SUPPORT_URL: process.env.SUPPORT_URL,
        SHOW_EMAIL_CHANNEL: process.env.SHOW_EMAIL_CHANNEL || 'false',
        ENABLE_COPPA_COMPLIANCE: (process.env.ENABLE_COPPA_COMPLIANCE || false),
        ENABLE_ACCOUNT_DELETION: (process.env.ENABLE_ACCOUNT_DELETION !== 'false'),
        COUNTRIES_WITH_DELETE_ACCOUNT_DISABLED: JSON.parse(process.env.COUNTRIES_WITH_DELETE_ACCOUNT_DISABLED || '[]'),
        ENABLE_DOB_UPDATE: (process.env.ENABLE_DOB_UPDATE || false),
        MARKETING_EMAILS_OPT_IN: (process.env.MARKETING_EMAILS_OPT_IN || false),
        PASSWORD_RESET_SUPPORT_LINK: process.env.PASSWORD_RESET_SUPPORT_LINK,
        LEARNER_FEEDBACK_URL: process.env.LEARNER_FEEDBACK_URL,
        LANGUAGE_PREFERENCE_COOKIE_NAME: process.env.LANGUAGE_PREFERENCE_COOKIE_NAME || 'openedx-language-preference',
      }, 'App loadConfig override handler');
    },
  },
});
