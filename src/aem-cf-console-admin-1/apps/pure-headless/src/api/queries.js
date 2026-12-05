// GraphQL text of the persisted queries, shown for reference in the "View GraphQL" flyout.
export const AuthorGQL = `query AuthorByPath($path: String!) {
  authorByPath(_path: $path) {
    item {
      _path
      firstName
      lastName
      profilePicture {
        ... on ImageRef {
          _path
        }
      }
      biography {
        html
      }
    }
  }
}`;

// The 'article-by-author' persisted query is shared with other apps; this lists what the app reads from it
export const ArticlesByAuthorGQL = `# wknd-shared/article-by-author
query ($authorFirstName: String!, $authorLastName: String!) {
  articleList(filter: {authorFragment: {firstName: {_expressions: [{value: $authorFirstName}]}, lastName: {_expressions: [{value: $authorLastName}]}}}) {
    items {
      _path
      title
      featuredImage {
        ... on ImageRef {
          _path
        }
      }
    }
  }
}`;

export const ScreenGQL = `query ScreenByPath($path: String!) {
  screen: screenByPath(_path: $path) {
    body: item {
      __typename
      _metadata {
        stringMetadata {
          name
          value
        }
      }
      header {
        ... on HeaderModel {
          __typename
          _path
          _metadata {
            stringMetadata {
              name
              value
            }
          }
          banner {
            __typename
            ... on ImageRef {
              mimeType
              _authorUrl
              _path
              width
              height
            }
          }
          navigationColor
          teaser {
            __typename
            title
            style
            preTitle
            callToAction
            callToActionLink: link {
              __typename
              ... on AdventureModel {
                _path
              }
              ... on ArticleModel {
                _path
              }
              ... on PageRef {
                _path
                _authorUrl
                _publishUrl
              }
            }
            asset {
              ... on MultimediaRef {
                _authorUrl
                format
                _publishUrl
              }
              ... on ImageRef {
                _authorUrl
                _path
                mimeType
                width
                height
              }
            }
            description {
              html
              plaintext
            }
            callToAction
          }
        }
      }
      block {
        ... on PageRef {
          _path
          _authorUrl
          _publishUrl
          __typename
        }
        ... on ImageListModel {
          _path
          style
          __typename
          _metadata {
            stringMetadata {
              value
              name
            }
          }
          imageListItems {
            __typename
            ... on AuthorModel {
              _path
              firstName
              lastName
              profilePicture {
                ... on ImageRef {
                  _path
                }
              }
              biography {
                html
              }
            }
            ... on PageRef {
              __typename
              _path
              _authorUrl
              _publishUrl
              type
            }
            ... on AdventureModel {
              __typename
              _path
              title
              adventureType
              price
              activity
              tripLength
              primaryImage {
                ... on ImageRef {
                  _path
                  mimeType
                  _authorUrl
                  width
                  height
                }
              }
            }
            ... on ArticleModel {
              __typename
              _path
              title
              slug
              featuredImage {
                ... on ImageRef {
                  _path
                  mimeType
                  _authorUrl
                  width
                  height
                }
              }
              authorFragment {
                ... on AuthorModel {
                  firstName
                  lastName
                }
              }
            }
          }
        }
        ... on TeaserModel {
          __typename
          _path
          _metadata {
            stringMetadata {
              name
              value
            }
          }
          title
          preTitle
          style
          asset {
            ... on MultimediaRef {
              _authorUrl
              format
              _publishUrl
            }
            ... on ImageRef {
              _authorUrl
              _path
              mimeType
              width
              height
            }
          }
          description {
            html
            plaintext
          }
          callToAction
          callToActionLink: link {
            __typename
            ... on AdventureModel {
              __typename
              _path
            }
            ... on ArticleModel {
              __typename
              _path
            }
            ... on PageRef {
              __typename
              _path
              _publishUrl
              _authorUrl
            }
          }
        }
      }
    }
  }
}
`;

export const NavigationGQL = `query ScreenList($locale: String!) {
  screenList(
    filter: {positionInNavigation: {_expressions: [{value: "dni", _operator: CONTAINS_NOT}]}}
    _locale: $locale
  ) {
    items {
      _metadata {
        stringMetadata {
          name
          value
        }
      }
      _path
      positionInNavigation
    }
  }
}`;

export const ConfigurationGQL = `query ConfigurationByPath($path: String!) {
  configurationByPath(
    _path: $path
  ) {
    item {
      adventuresHome
      homePage {
        ... on ScreenModel {
          _path
        }
      }
      copyright
      siteLogo {
        ... on ImageRef {
          _authorUrl
          _path
        }
      }
      overview {
        ... on ImageRef {
          _path
          _authorUrl
        }
      }
      itinerary {
        ... on ImageRef {
          _path
          _authorUrl
        }
      }
      whatToBring {
        ... on ImageRef {
          _path
          _authorUrl
        }
      }
    }
  }
}
`;

// The 'article-by-path' persisted query is shared with other apps; this lists what the app reads from it
export const ArticleGQL = `# wknd-shared/article-by-path
query ($articlePath: String!) {
  articleByPath(_path: $articlePath) {
    item {
      _path
      title
      slug
      main { json }
      featuredImage { _path }
      authorFragment {
        firstName
        lastName
        profilePicture { _path }
      }
    }
  }
}`;
