import {addPage, createSite, deleteNode, deleteSite, enableModule, publishAndWaitJobEnding} from '@jahia/cypress';

export const MODULE_ID = 'media-galleries';
const TEMPLATE_SET = 'bootstrap5-templates-starter';
const PAGE_TEMPLATE = 'starter';
/** The area of the starter page template that holds the components. */
export const AREA = 'pagecontent';

/** A property in the InputJCRProperty shape of the GraphQL API. */
export type JcrProperty = {name: string; value?: string; values?: string[]; language?: string; type?: string};
/** A node in the InputJCRNode shape of the GraphQL API. */
export type JcrNode = {name: string; primaryNodeType: string; properties?: JcrProperty[]; children?: JcrNode[]; mixins?: string[]};

type MutationResult = Error | {errors?: unknown[]};

/** Fails the test when a cy.apollo call yielded an error: the command yields it instead of failing. */
export const expectNoErrors = (label: string) => (result: MutationResult): void => {
    const errors = result instanceof Error ? result.message : JSON.stringify(result.errors);
    expect(errors, `errors of ${label}`).to.equal(undefined);
};

/** An English property value. */
export const en = (name: string, value: string): JcrProperty => ({name, value, language: 'en'});

export const pagePath = (siteKey: string, page: string): string => `/sites/${siteKey}/home/${page}`;
export const areaPath = (siteKey: string, page: string): string => `${pagePath(siteKey, page)}/${AREA}`;
export const liveUrl = (siteKey: string, page: string, language = 'en'): string =>
    `/cms/render/live/${language}${pagePath(siteKey, page)}.html`;

/**
 * Creates an empty site on the Bootstrap 5 starter template set, with this module enabled.
 * The media-galleries views need a template that renders the area of a page.
 */
export const setupSite = (siteKey: string): void => {
    cy.login();
    // Recover from a run that stopped before its after() hook
    deleteSite(siteKey);
    createSite(siteKey, {templateSet: TEMPLATE_SET, serverName: 'localhost', locale: 'en'});
    enableModule(MODULE_ID, siteKey);
};

/** Creates the site before the tests of the current describe block and deletes it after them. */
export const useSite = (siteKey: string): void => {
    before(() => setupSite(siteKey));
    after(() => {
        cy.apolloClient();
        cy.login();
        deleteSite(siteKey);
    });
};

/** Adds a page under home whose area holds `components`, in that order. */
export const addComponentsPage = (siteKey: string, page: string, components: JcrNode[]): void => {
    // A retried test adds the same page again
    deleteNode(pagePath(siteKey, page));
    addPage({
        parentPathOrId: `/sites/${siteKey}/home`,
        name: page,
        template: PAGE_TEMPLATE,
        title: page,
        language: 'en',
        children: [{name: AREA, primaryNodeType: 'jnt:contentList', children: components}]
    }).should(expectNoErrors(`the page ${page}`));
};

/** Publishes the page with its subnodes in English and waits for the job. */
export const publishPage = (siteKey: string, page: string): void => {
    publishAndWaitJobEnding(pagePath(siteKey, page), ['en']);
};

/**
 * Yields the live page as an unauthenticated visitor receives it, parsed but not run: no script of
 * the page executes, so an assertion reads the markup that the module wrote.
 */
export const guestPage = (siteKey: string, page: string): Cypress.Chainable<{body: string; doc: Document}> => {
    cy.logout();
    return cy.request({url: liveUrl(siteKey, page)}).then(response => {
        expect(response.status, 'status of the live page').to.equal(200);
        const body = String(response.body);
        return {body, doc: new DOMParser().parseFromString(body, 'text/html')};
    });
};

/** The elements of `doc` that carry an inline event handler attribute, such as onerror. */
export const elementsWithHandlers = (doc: Document): Element[] =>
    Array.from(doc.querySelectorAll('*')).filter(element =>
        Array.from(element.attributes).some(attribute => attribute.name.toLowerCase().startsWith('on')));
