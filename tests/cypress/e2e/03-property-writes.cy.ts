import {addNode, createUser, deleteNode, deleteUser, getNodeByPath, grantRoles, publishAndWaitJobEnding, setNodeProperty, uploadFile} from '@jahia/cypress';
import {addComponentsPage, areaPath, elementsWithHandlers, en, expectNoErrors, guestPage, liveUrl, publishPage, useSite} from '../utils/site';

type StoredValue = {data?: {jcr?: {nodeByPath?: {properties?: {value: string}[]}}}};
type PageFlags = {sec586Alt?: boolean; sec586Link?: boolean};

// SEC-586: an author chooses the title of an internal video, the external link of a video heading
// and the names of the images that an image gallery lists. A visitor must receive each as text, and a
// link only when it points to a web or mail address or to a path on the server.
describe('Video titles, links and image names written by an author', () => {
    const siteKey = 'mgsec586';
    const author = 'mg586-author';
    const secret = `Mg-${Cypress._.random(1e9)}-pw`;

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

    /** The author writes `value` into `property` of the node, then root checks that the write is stored. */
    const writeAsAuthor = (path: string, property: string, value: string): void => {
        cy.apolloClient({username: author, password: secret});
        setNodeProperty(path, property, value, 'en').should(expectNoErrors(`the author's write on ${path}`));
        cy.apolloClient();
        getNodeByPath(path, [property], 'en').then((result: StoredValue) => {
            expect(result?.data?.jcr?.nodeByPath?.properties?.[0]?.value, `stored ${property} of ${path}`).to.equal(value);
        });
    };

    /** Visits the live page as a guest and yields the flags that a payload would set. */
    const visitAsGuest = (page: string): Cypress.Chainable<PageFlags> => {
        // The starter template loads no jQuery, which the inline scripts of the views call
        cy.on('uncaught:exception', error => !/\$ is not defined|jQuery is not defined/.test(error.message));
        cy.logout();
        cy.visit(liveUrl(siteKey, page));
        return cy.window().then(win => win as unknown as PageFlags);
    };

    it('renders the title of an internal video as text, in its thumbnail text and caption', () => {
        const page = 'internal';
        const title = 'x" onmouseover="window.sec586Alt=true" data-sec586="';
        addComponentsPage(siteKey, page, [{
            name: 'videos',
            primaryNodeType: 'mgnt:videoGallery',
            properties: [en('jcr:title', 'Videos'), {name: 'itemWidth', value: '250'}],
            children: [{name: 'clip', primaryNodeType: 'mgnt:internalVideo', properties: [en('jcr:title', 'Clip')]}]
        }]);
        writeAsAuthor(`${areaPath(siteKey, page)}/videos/clip`, 'jcr:title', title);
        publishPage(siteKey, page);

        guestPage(siteKey, page).then(({doc}) => {
            const thumbnail = doc.querySelector('img.thumb');
            expect(thumbnail?.getAttribute('alt'), 'thumbnail text').to.equal(title);
            expect(thumbnail?.hasAttribute('data-sec586'), 'attribute added by the title').to.equal(false);
            expect(doc.querySelector('figcaption.figure-caption')?.textContent, 'caption').to.equal(title);
            expect(elementsWithHandlers(doc).map(element => element.outerHTML), 'elements with an event handler').to.deep.equal([]);
        });
    });

    it('renders an external link only for a web or mail address or a server path, and escapes it', () => {
        const page = 'links';
        // Each heading is titled after its case. The value is written by the author.
        const links: [string, string, string | null][] = [
            ['https', 'https://www.jahia.com/', 'https://www.jahia.com/'],
            ['mailto', 'mailto:info@jahia.com', 'mailto:info@jahia.com'],
            ['path', '/sites/mgsec586/home.html', '/sites/mgsec586/home.html'],
            ['quote', 'https://www.jahia.com/?q="><img src=x onerror="window.sec586Link=true">', 'https://www.jahia.com/?q="><img src=x onerror="window.sec586Link=true">'],
            // The payload under test: the view must refuse this scheme
            // eslint-disable-next-line no-script-url
            ['javascript', 'javascript:window.sec586Link=true', null],
            ['mixed-case', '  JaVaScRiPt:window.sec586Link=true', null],
            ['tab', 'java\tscript:window.sec586Link=true', null],
            ['data', 'data:text/html,<script>window.sec586Link=true</script>', null],
            ['vbscript', 'vbscript:msgbox(1)', null],
            ['protocol-relative', '//sec586.invalid/x', null],
            ['backslash', '/\\sec586.invalid/x', null]
        ];
        addComponentsPage(siteKey, page, links.map(([name]) => ({
            name,
            primaryNodeType: 'mgnt:videoHeading',
            mixins: ['mgmix:externalLink'],
            properties: [en('jcr:title', name), {name: 'linkType', value: 'externalLink'}, {name: 'externalLink', value: 'https://www.jahia.com/'}]
        })));
        links.forEach(([name, value]) => writeAsAuthor(`${areaPath(siteKey, page)}/${name}`, 'externalLink', value));
        publishPage(siteKey, page);

        guestPage(siteKey, page).then(({doc}) => {
            // The link covers the heading and has no text: the title of the heading names it for a screen reader
            const rendered = Array.from(doc.querySelectorAll('.video-background-content')).map(heading => [
                heading.querySelector('h1')?.textContent,
                heading.querySelector('a.video__link')?.getAttribute('href') ?? null,
                heading.querySelector('a.video__link')?.getAttribute('aria-label') ?? null
            ]);
            expect(rendered, 'link of each heading').to.deep.equal(links.map(([name, , href]) => [name, href, href === null ? null : name]));
            expect(elementsWithHandlers(doc).map(element => element.outerHTML), 'elements with an event handler').to.deep.equal([]);
        });
        visitAsGuest(page).then(flags => {
            expect(flags.sec586Link, 'script of a link').to.equal(undefined);
        });
    });

    it('renders the name of each listed image as text', () => {
        const page = 'images';
        const folder = `/sites/${siteKey}/files/sec586`;
        const name = 'pic" onmouseover="window.sec586Alt=true" data-sec586="';
        deleteNode(folder);
        addNode({parentPathOrId: `/sites/${siteKey}/files`, name: 'sec586', primaryNodeType: 'jnt:folder'})
            .should(expectNoErrors('the image folder'));
        // The author uploads the image and chooses its name
        cy.apolloClient({username: author, password: secret});
        uploadFile('pixel.png', folder, name, 'image/png').should(expectNoErrors('the author\'s upload'));
        cy.apolloClient();
        getNodeByPath(`${folder}/${name}`, [], 'en', []).its('data.jcr.nodeByPath.name').should('equal', name);

        getNodeByPath(folder).its('data.jcr.nodeByPath.uuid').then((folderUuid: string) => {
            addComponentsPage(siteKey, page, [{
                name: 'gallery',
                primaryNodeType: 'mgnt:imageGallery',
                mixins: ['mgmix:directoryLink'],
                properties: [
                    en('jcr:title', 'Images'),
                    {name: 'imgGalleryType', value: 'imgDirectory'},
                    {name: 'folder', value: folderUuid, type: 'WEAKREFERENCE'}
                ]
            }]);
        });
        // The gallery lists the folder in live: publish the folder with its image, then the page
        publishAndWaitJobEnding(folder, ['en']);
        publishPage(siteKey, page);

        guestPage(siteKey, page).then(({doc}) => {
            const images = Array.from(doc.querySelectorAll('.page-top img.zoom'));
            expect(images.map(img => img.getAttribute('alt')), 'image texts').to.deep.equal([name]);
            expect(images[0].hasAttribute('data-sec586'), 'attribute added by the name').to.equal(false);
            expect(elementsWithHandlers(doc).map(element => element.outerHTML), 'elements with an event handler').to.deep.equal([]);
        });
    });
});
