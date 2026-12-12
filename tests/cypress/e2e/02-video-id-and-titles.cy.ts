import {createUser, deleteUser, getNodeByPath, grantRoles, setNodeProperty} from '@jahia/cypress';
import {addComponentsPage, areaPath, elementsWithHandlers, en, expectNoErrors, guestPage, liveUrl, pagePath, publishPage, useSite} from '../utils/site';

type StoredValue = {data?: {jcr?: {nodeByPath?: {properties?: {value: string}[]}}}};
type PageFlags = {sec407Title?: boolean; sec407Id?: boolean; sec407Script?: boolean};

// SEC-407: an author chooses the titles of the galleries and the id of an external video. A visitor
// must receive a title as text, and an id that is not a provider id must reach no URL, attribute or script.
describe('Gallery titles and video ids written by an author', () => {
    const siteKey = 'mgsec407';
    const author = 'mg407-author';
    const secret = `Mg-${Cypress._.random(1e9)}-pw`;
    const title = '"><img src=x onerror="window.sec407Title=true">';

    useSite(siteKey);

    before(() => {
        cy.login();
        createUser(author, secret);
        grantRoles(`/sites/${siteKey}`, ['editor'], author, 'USER');
    });

    after(() => {
        cy.apolloClient();
        cy.login();
        deleteUser(author);
    });

    beforeEach(() => {
        cy.apolloClient();
        cy.login();
    });

    /** The author writes `value` into `property` of each node, then root checks that the writes are stored. */
    const writeAsAuthor = (paths: string[], property: string, value: string): void => {
        cy.apolloClient({username: author, password: secret});
        paths.forEach(path => setNodeProperty(path, property, value, 'en').should(expectNoErrors(`the author's write on ${path}`)));
        cy.apolloClient();
        paths.forEach(path => getNodeByPath(path, [property], 'en').then((result: StoredValue) => {
            expect(result?.data?.jcr?.nodeByPath?.properties?.[0]?.value, `stored ${property} of ${path}`).to.equal(value);
        }));
    };

    /** Visits the live page as a guest and yields the flags that a payload would set. */
    const visitAsGuest = (page: string): Cypress.Chainable<PageFlags> => {
        // The starter template loads no jQuery, which the inline scripts of the views call
        cy.on('uncaught:exception', error => !/\$ is not defined|jQuery is not defined/.test(error.message));
        cy.logout();
        cy.visit(liveUrl(siteKey, page));
        return cy.window().then(win => win as unknown as PageFlags);
    };

    it('renders the title of each gallery and video as text', () => {
        const page = 'titles';
        const area = areaPath(siteKey, page);
        addComponentsPage(siteKey, page, [
            {
                name: 'videos',
                primaryNodeType: 'mgnt:videoGallery',
                properties: [en('jcr:title', 'Videos'), {name: 'itemWidth', value: '250'}],
                children: [{
                    name: 'clip',
                    primaryNodeType: 'mgnt:externalVideo',
                    properties: [en('jcr:title', 'Clip'), {name: 'videoService', value: 'youtube'}, en('videoId', 'dQw4w9WgXcQ')]
                }]
            },
            {name: 'images', primaryNodeType: 'mgnt:imageGallery', properties: [en('jcr:title', 'Images')]},
            {name: 'heading', primaryNodeType: 'mgnt:videoHeading', properties: [en('jcr:title', 'Heading')]}
        ]);
        writeAsAuthor([`${area}/videos`, `${area}/videos/clip`, `${area}/images`, `${area}/heading`], 'jcr:title', title);
        publishPage(siteKey, page);

        guestPage(siteKey, page).then(({doc}) => {
            expect(doc.querySelector('h1.video-title')?.textContent, 'video gallery title').to.equal(title);
            expect(doc.querySelector('.page-top h2')?.textContent, 'image gallery title').to.equal(title);
            expect(doc.querySelector('.video-background-content h1')?.textContent, 'video heading title').to.equal(title);
            expect(doc.querySelector('figcaption.figure-caption')?.textContent, 'video caption').to.equal(title);
            expect(doc.querySelector('img.thumb')?.getAttribute('alt'), 'thumbnail text').to.equal(title);
            expect(elementsWithHandlers(doc).map(element => element.outerHTML), 'elements with an event handler').to.deep.equal([]);
        });
        visitAsGuest(page).then(flags => {
            expect(flags.sec407Title, 'handler of a title').to.equal(undefined);
        });
    });

    it('renders no video whose id is not a provider id, and keeps a valid one', () => {
        const page = 'ids';
        const gallery = `${areaPath(siteKey, page)}/videos`;
        const video = (name: string, service: string) => ({
            name,
            primaryNodeType: 'mgnt:externalVideo',
            properties: [en('jcr:title', name), {name: 'videoService', value: service}, en('videoId', 'dQw4w9WgXcQ')]
        });
        addComponentsPage(siteKey, page, [{
            name: 'videos',
            primaryNodeType: 'mgnt:videoGallery',
            properties: [en('jcr:title', 'Videos'), {name: 'itemWidth', value: '250'}],
            children: [video('control', 'youtube'), video('attribute', 'youtube'), video('srcset', 'vimeo'), video('script', 'wistia')]
        }]);
        // The id leaves the src of the frame and of the thumbnail
        writeAsAuthor([`${gallery}/attribute`], 'videoId', '"><img src=x onerror="window.sec407Id=true">');
        // The id adds a candidate on another origin to the srcset of the Vimeo thumbnail
        writeAsAuthor([`${gallery}/srcset`], 'videoId', '76979871 640w, https://sec407.invalid/x.jpg');
        // The id leaves the string of the Wistia script
        writeAsAuthor([`${gallery}/script`], 'videoId', 'x");window.sec407Script=true;("');
        publishPage(siteKey, page);

        guestPage(siteKey, page).then(({body, doc}) => {
            const frames = Array.from(doc.querySelectorAll('iframe')).map(frame => frame.getAttribute('src'));
            expect(frames, 'video frames').to.deep.equal(['https://www.youtube.com/embed/dQw4w9WgXcQ']);
            const captions = Array.from(doc.querySelectorAll('figcaption.figure-caption')).map(caption => caption.textContent);
            expect(captions, 'rendered videos').to.deep.equal(['control']);
            expect(elementsWithHandlers(doc).map(element => element.outerHTML), 'elements with an event handler').to.deep.equal([]);
            ['sec407Id', 'sec407.invalid', 'sec407Script'].forEach(marker => {
                expect(body, `page text: ${marker}`).not.to.contain(marker);
            });
        });
        visitAsGuest(page).then(flags => {
            expect(flags.sec407Id, 'handler of an id').to.equal(undefined);
            expect(flags.sec407Script, 'script of an id').to.equal(undefined);
        });

        // In edit mode, an editor sees why each of the three videos is missing
        cy.login();
        cy.request(`/cms/editframe/default/en${pagePath(siteKey, page)}.html`).then(response => {
            const body = String(response.body);
            expect(body.split('This video is not shown').length - 1, 'messages in edit mode').to.equal(3);
            ['sec407Id', 'sec407.invalid', 'sec407Script'].forEach(marker => {
                expect(body, `edit mode text: ${marker}`).not.to.contain(marker);
            });
        });
    });
});
