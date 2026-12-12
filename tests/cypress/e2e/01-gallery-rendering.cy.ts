import {addComponentsPage, en, guestPage, publishPage, useSite} from '../utils/site';

// What a visitor receives when an author fills the components in the ordinary way.
describe('Media galleries rendered to a visitor', () => {
    const siteKey = 'mgrender';

    useSite(siteKey);

    beforeEach(() => {
        cy.apolloClient();
        cy.login();
    });

    it('renders a video gallery with a YouTube, a Vimeo, a Wistia and an internal video', () => {
        addComponentsPage(siteKey, 'videos', [{
            name: 'gallery',
            primaryNodeType: 'mgnt:videoGallery',
            properties: [
                en('jcr:title', 'Our videos'),
                en('bannerText', '<p>Watch <strong>them</strong></p>'),
                {name: 'itemWidth', value: '250'}
            ],
            children: [
                {
                    name: 'youtube',
                    primaryNodeType: 'mgnt:externalVideo',
                    properties: [en('jcr:title', 'A YouTube video'), {name: 'videoService', value: 'youtube'}, en('videoId', 'dQw4w9WgXcQ')]
                },
                {
                    name: 'vimeo',
                    primaryNodeType: 'mgnt:externalVideo',
                    properties: [en('jcr:title', 'A Vimeo video'), {name: 'videoService', value: 'vimeo'}, en('videoId', '76979871')]
                },
                {
                    name: 'wistia',
                    primaryNodeType: 'mgnt:externalVideo',
                    properties: [en('jcr:title', 'A Wistia video'), {name: 'videoService', value: 'wistia'}, en('videoId', 'e4a27b971d')]
                },
                {
                    // No file: the view still renders the thumbnail and the caption
                    name: 'internal',
                    primaryNodeType: 'mgnt:internalVideo',
                    properties: [en('jcr:title', 'An internal video')]
                }
            ]
        }]);
        publishPage(siteKey, 'videos');

        guestPage(siteKey, 'videos').then(({doc}) => {
            expect(doc.querySelector('h1.video-title')?.textContent, 'gallery title').to.equal('Our videos');
            // BannerText is richtext: its markup is the author's, by design. The view wraps it in a <p>,
            // which a parser closes before the <p> of the banner, so read it from the gallery body.
            expect(doc.querySelector('.video-body strong')?.textContent, 'banner markup').to.equal('them');

            const frames = Array.from(doc.querySelectorAll('iframe.embed-responsive-item')).map(frame => frame.getAttribute('src'));
            expect(frames, 'video frames').to.deep.equal([
                'https://www.youtube.com/embed/dQw4w9WgXcQ',
                'https://player.vimeo.com/video/76979871',
                'https://fast.wistia.net/embed/iframe/e4a27b971d'
            ]);

            const captions = Array.from(doc.querySelectorAll('figcaption.figure-caption')).map(caption => caption.textContent);
            expect(captions, 'captions').to.deep.equal(['A YouTube video', 'A Vimeo video', 'A Wistia video', 'An internal video']);

            const thumbnails = Array.from(doc.querySelectorAll('img.thumb'));
            expect(thumbnails.map(img => img.getAttribute('alt')), 'thumbnail texts').to.deep.equal(captions);
            expect(thumbnails[0].getAttribute('src'), 'YouTube thumbnail').to.equal('https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg');
            expect(thumbnails[1].getAttribute('src'), 'Vimeo thumbnail').to.equal('https://vumbnail.com/76979871.jpg');
            expect(thumbnails[2].getAttribute('data-src'), 'Wistia video of the thumbnail').to.equal('e4a27b971d');
        });
    });

    it('renders an image gallery title and banner', () => {
        addComponentsPage(siteKey, 'images', [{
            name: 'gallery',
            primaryNodeType: 'mgnt:imageGallery',
            properties: [en('jcr:title', 'Our pictures'), en('bannerText', '<p>Look at <em>them</em></p>')]
        }]);
        publishPage(siteKey, 'images');

        guestPage(siteKey, 'images').then(({doc}) => {
            expect(doc.querySelector('.page-top h2')?.textContent, 'gallery title').to.equal('Our pictures');
            expect(doc.querySelector('.page-top em')?.textContent, 'banner markup').to.equal('them');
        });
    });

    it('renders a video heading with an external link', () => {
        addComponentsPage(siteKey, 'heading', [{
            name: 'heading',
            primaryNodeType: 'mgnt:videoHeading',
            mixins: ['mgmix:externalLink'],
            properties: [
                en('jcr:title', 'Welcome'),
                en('caption', '<p>An <em>introduction</em></p>'),
                {name: 'linkType', value: 'externalLink'},
                {name: 'externalLink', value: 'https://www.jahia.com/'}
            ]
        }]);
        publishPage(siteKey, 'heading');

        guestPage(siteKey, 'heading').then(({doc}) => {
            expect(doc.querySelector('.video-background-content h1')?.textContent, 'heading title').to.equal('Welcome');
            expect(doc.querySelector('.video-background-content em')?.textContent, 'caption markup').to.equal('introduction');
            const link = doc.querySelector('a.video__link');
            expect(link?.getAttribute('href'), 'link').to.equal('https://www.jahia.com/');
            expect(link?.getAttribute('target'), 'link target').to.equal('_blank');
        });
    });
});
