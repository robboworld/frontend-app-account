import React from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';
import { AppContext } from '@edx/frontend-platform/react';
import {
  render, screen, fireEvent,
} from '@testing-library/react';
import configureStore from 'redux-mock-store';
import { IntlProvider, injectIntl } from '@edx/frontend-platform/i18n';

import AccountSettingsPage from '../AccountSettingsPage';
import mockData from './mockData';
import { openForm, saveSettings, updateDraft } from '../data/actions';

jest.mock('../robbo-customization/data', () => ({
  loadWhatsNewPlacement: jest.fn().mockResolvedValue(null),
}));

const mockDispatch = jest.fn();
jest.mock('@edx/frontend-platform/analytics', () => ({
  sendTrackingLogEvent: jest.fn(),
}));

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: () => mockDispatch,
}));

jest.mock('@edx/frontend-platform/auth');
// Robbo: the phone field picks country names by getLocale(); the app configures i18n before render, this test does not.
jest.mock('@edx/frontend-platform/i18n', () => ({
  ...jest.requireActual('@edx/frontend-platform/i18n'),
  getLocale: jest.fn(() => 'en'),
}));

const IntlAccountSettingsPage = injectIntl(AccountSettingsPage);

const middlewares = [thunk];
const mockStore = configureStore(middlewares);

describe('AccountSettingsPage', () => {
  let props = {};
  let store = {};
  const { scrollIntoView } = HTMLElement.prototype;
  const appContext = { locale: 'en', authenticatedUser: { userId: 3, roles: [] } };
  const reduxWrapper = children => (
    <AppContext.Provider value={appContext}>
      <Router>
        <IntlProvider locale="en">
          <Provider store={store}>
            {children}
          </Provider>
        </IntlProvider>
      </Router>
    </AppContext.Provider>
  );

  beforeEach(() => {
    // The editing fixture has no authenticated client for the independent notification APIs.
    store = mockStore({
      ...mockData,
      notificationPreferences: { ...mockData.notificationPreferences, showPreferences: false },
    });
    props = {
      loaded: true,
      siteLanguage: {},
      formValues: {
        username: 'test_username',
        accomplishments_shared: false,
        name: 'test_name',
        email: 'test_email@test.com',
        id: 534,
        extended_profile: [
          {
            field_name: 'work_experience',
            field_value: '',
          },
        ],

      },
      fetchSettings: jest.fn(),
    };
  });

  afterEach(() => jest.clearAllMocks());

  beforeAll(() => {
    HTMLElement.prototype.scrollIntoView = jest.fn();
    global.lightningjs = {
      require: jest.fn().mockImplementation((module, url) => ({ moduleName: module, url })),
    };
  });

  afterAll(() => {
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    delete global.lightningjs;
  });

  it('renders AccountSettingsPage correctly with editing enabled', async () => {
    const { getByText, rerender, getByLabelText } = render(reduxWrapper(<IntlAccountSettingsPage {...props} />));

    expect(getByText('Work Experience')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add work experience' }));
    expect(store.getActions()).toContainEqual(openForm('work_experience'));

    store = mockStore({
      ...store.getState(),
      accountSettings: {
        ...mockData.accountSettings,
        openFormId: 'work_experience',
      },
    });
    rerender(reduxWrapper(<IntlAccountSettingsPage {...props} />));

    const submitButton = screen.getByText('Save');
    expect(submitButton).toBeInTheDocument();

    const workExperienceSelect = getByLabelText('Work Experience');

    fireEvent.click(workExperienceSelect);
    fireEvent.click(screen.getByRole('button', { name: '4' }));
    expect(workExperienceSelect).toHaveAttribute('aria-expanded', 'false');

    expect(store.getActions()).toContainEqual(updateDraft('work_experience', '4'));

    // redux-mock-store records actions without reducing them. Render the saved draft before submission.
    const state = store.getState();
    store = mockStore({
      ...state,
      accountSettings: { ...state.accountSettings, drafts: { work_experience: '4' } },
    });
    rerender(reduxWrapper(<IntlAccountSettingsPage {...props} />));
    fireEvent.click(screen.getByText('Save'));
    expect(store.getActions()).toContainEqual(saveSettings('work_experience', '4', {
      extended_profile: [{ field_name: 'work_experience', field_value: '4' }],
    }));
  });
});
