/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// The browser loads the connection settings shared with the other apps from public/session-config.js
window.WKND_RUNTIME_NAMESPACE = window.WKND_RUNTIME_NAMESPACE || 'test-ns';
window.WkndSessionConfig = require('../public/session-config.js');
