# AEM Pure Headless Demo

## Overview

This demo include pure headless and headful content delivered from Experience Fragments.  The intent of this demo is to show how you would connect an application to AEM using GraphQL and Content Services.  The site can be found [here](https://aem-pure-headless.vercel.app/). It runs independently outside of AEM and can be shared and customized.  

There are 3 possible configurations for this demo.

1. You can use the demo as is from <a href='https://aem-pure-headless.vercel.app/'>this link</a>.  This will be a fully headless site using GraphQL and Experience Fragments from AEM.  You can use the the View GQL button to share the Request and Response from AEM.  This should be used for quick overviews where you simply want a discuss how a site would use AEM headlessly.

2. If you want to customize the content, you can use the Headless First Experience Template found in Reference Demo Addon found inside of a sandbox environment.  

![Settings](./public/headless-first.png)

Then proceed to the settings tab in the app and enter the url of your author environment and the name of your project.  Your project name will be the same as the name of the new site you created using the Experience Template.

A short video walking through how to configure can be found [here](https://youtu.be/ZSuPDFAAwj8).

3. If you want to fully customize the demo, you clone the <a href='https://github.com/lamontacrook/aem-pure-headless'>project</a> and build it locally.  This site does not use an .env file for configuration properties.  Instead it uses this setting page for configuration.  Forthcoming video on how to navigate then project.

### Dependencies

This demo out of the box depends on WKND Site being installed and having the name wknd-site.  This can be changed by editing the fragments that contain references to the experience fragments.  Instruction on how to do can be found on the settings tab after authentication.

![References](./public/references.png)

### Images

Images use the original asset `_path` on AEM Publish, matching the React and
Next.js apps. No WebP presets, generated image renditions, or rendition
configuration are required. The persisted query definitions in [gql/](./gql/)
request image `_path` fields without asset transforms. Existing queries that
return `_authorUrl` or `_publishUrl` also work; Author image URLs are served
from the corresponding Publish host.

### Author cards

Image lists support `AuthorModel` alongside adventures, articles, and experience
fragments. Author cards use `firstName`, `lastName`, `profilePicture._path`, and
`biography.html`; the authored `style` selects a grid with biographies or a
portrait slider. Portraits and names link to a contributor profile at
`#/contributor/<content-fragment-path>`. Profiles support direct visits and
reloads, load authored biography text when present, and use original portraits.
Grid portraits have a consistent crop, accented name panels, and subtle
hover effects that respect reduced-motion preferences.

Deploy the matching screen query from [gql/](./gql/) to the
`wknd-shared/gql-demo-screen` persisted query in AEM (or `gql-demo-screen-v3`
for the alternate screen mode). Local query edits alone do not update AEM.
Contributor profiles additionally require [gql-demo-author](./gql/gql-demo-author.txt)
deployed as `wknd-shared/gql-demo-author`, with a `path` variable. The
"Authored Articles" section lists the contributor's articles from the shared
`wknd-shared/article-by-author` query, filtered by first and last name.

### Universal Editor

The app loads the Universal Editor script with the saved Author host, like the React
and Next.js apps. Screens, teasers, image-list cards, adventure and article pages,
and contributor profiles carry `data-aue-*` attributes that name the content fragment
and the property to edit. A hero built from another fragment (an adventure or an
article) maps its fields with `authorProps`; fields mapped to `null` are derived and
stay read-only. The header, navigation and footer are intentionally not editable.

The page registers the component catalog and Screen filter from `public/static/`.
After deploying, reload Universal Editor, select **Screen**, and use **Add** to
insert a Teaser or **Image List (image-grid)**. New image lists start empty with
the `image-grid` style. Select the Image List and use **Add → Adventure** to
create a new Adventure and append it to the list's `imageListItems` references.
Existing references can also be maintained in the AEM Content Fragment editor.
The Screen targets the configured home fragment on the root
route and the selected fragment on other routes.

The catalog defines Teaser, Image List, and Adventure creation. Their `cfModel` and `cfFolder`
in [component-definition.json](./public/static/component-definition.json) must
exist on your Author instance and allow creation by the current user. All create
fragments under `/content/dam/gql-demo-template/site/en/global`. Teaser and Image
List use models under `/conf/wknd-shared/gql-demo-template/settings/dam/cfm/models`;
Adventure uses `/conf/wknd-shared/settings/dam/cfm/models/adventure`.
The Image List model must allow Adventure references in `imageListItems`.
The Screen filter already permits the `image-list` component ID.

Teaser creation defaults use the fragment field names `description` and
`callToAction`, not `text` and `cta`. A "Field ... not found in fragment" error
during creation means a template property does not exist on the selected AEM
model. Keep these names aligned with that model, then redeploy and reload the
editor to load the updated catalog.

### Authentication

An authentication token is no longer needed.  Simply make sure that you are running the app in the same browser and in a different be logged into your AEM instance.