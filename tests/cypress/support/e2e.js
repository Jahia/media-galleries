import 'cypress-wait-until';
import 'cypress-axe';
import addContext from 'mochawesome/addContext';
import {jsErrorsLogger} from '@jahia/cypress';

// Fail the test that logged a console error, not the last test of the spec.
// Cypress fails the test on an uncaught exception by default.
jsErrorsLogger.setStrategy(jsErrorsLogger.STRATEGY.failAfterEach);
jsErrorsLogger.enable();

// eslint-disable-next-line @typescript-eslint/no-var-requires
require('cypress-terminal-report/src/installLogsCollector')();
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('@jahia/cypress/dist/support/registerSupport').registerSupport();

// Only a failed test has a screenshot. The after:spec hook in cypress.config.ts keeps only
// the videos of specs with a failure.
Cypress.on('test:after:run', (test, runnable) => {
    if (test.state !== 'failed') {
        return;
    }

    const specName = Cypress.spec.relative.replace('cypress/e2e/', '');
    const retry = runnable.currentRetry();
    const attempt = retry > 0 ? ` (attempt ${retry + 1})` : '';
    addContext({test}, `screenshots/${specName}/${runnable.titlePath().join(' -- ')} (failed)${attempt}.png`);
    addContext({test}, `videos/${specName}.mp4`);
});
