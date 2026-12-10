(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,36938,e=>{"use strict";var t=`{
  "connect_wallet": {
    "label": "Connect Wallet",
    "wrong_network": {
      "label": "Wrong network"
    }
  },

  "intro": {
    "title": "What is a Wallet?",
    "description": "A wallet is used to send, receive, store, and display digital assets. It's also a new way to log in, without needing to create new accounts and passwords on every website.",
    "digital_asset": {
      "title": "A Home for your Digital Assets",
      "description": "Wallets are used to send, receive, store, and display digital assets like Ethereum and NFTs."
    },
    "login": {
      "title": "A New Way to Log In",
      "description": "Instead of creating new accounts and passwords on every website, just connect your wallet."
    },
    "get": {
      "label": "Get a Wallet"
    },
    "learn_more": {
      "label": "Learn More"
    }
  },

  "sign_in": {
    "label": "Verify your account",
    "description": "To finish connecting, you must sign a message in your wallet to verify that you are the owner of this account.",
    "message": {
      "send": "Sign message",
      "preparing": "Preparing message...",
      "cancel": "Cancel",
      "preparing_error": "Error preparing message, please retry!"
    },
    "signature": {
      "waiting": "Waiting for signature...",
      "verifying": "Verifying signature...",
      "signing_error": "Error signing message, please retry!",
      "verifying_error": "Error verifying signature, please retry!",
      "oops_error": "Oops, something went wrong!"
    }
  },

  "connect": {
    "label": "Connect",
    "title": "Connect a Wallet",
    "new_to_ethereum": {
      "description": "New to Ethereum wallets?",
      "learn_more": {
        "label": "Learn More"
      }
    },
    "learn_more": {
      "label": "Learn more"
    },
    "recent": "Recent",
    "status": {
      "opening": "Opening %{wallet}...",
      "connecting": "Connecting",
      "connect_mobile": "Continue in %{wallet}",
      "not_installed": "%{wallet} is not installed",
      "not_available": "%{wallet} is not available",
      "confirm": "Confirm connection in the extension",
      "confirm_mobile": "Accept connection request in the wallet"
    },
    "secondary_action": {
      "get": {
        "description": "Don't have %{wallet}?",
        "label": "GET"
      },
      "install": {
        "label": "INSTALL"
      },
      "retry": {
        "label": "RETRY"
      }
    },
    "walletconnect": {
      "description": {
        "full": "Need the official WalletConnect modal?",
        "compact": "Need the WalletConnect modal?"
      },
      "open": {
        "label": "OPEN"
      }
    }
  },

  "connect_scan": {
    "title": "Scan with %{wallet}",
    "fallback_title": "Scan with your phone"
  },

  "connector_group": {
    "installed": "Installed",
    "recommended": "Recommended",
    "other": "Other",
    "popular": "Popular",
    "more": "More",
    "others": "Others"
  },

  "get": {
    "title": "Get a Wallet",
    "action": {
      "label": "GET"
    },
    "mobile": {
      "description": "Mobile Wallet"
    },
    "extension": {
      "description": "Browser Extension"
    },
    "mobile_and_extension": {
      "description": "Mobile Wallet and Extension"
    },
    "mobile_and_desktop": {
      "description": "Mobile and Desktop Wallet"
    },
    "looking_for": {
      "title": "Not what you're looking for?",
      "mobile": {
        "description": "Select a wallet on the main screen to get started with a different wallet provider."
      },
      "desktop": {
        "compact_description": "Select a wallet on the main screen to get started with a different wallet provider.",
        "wide_description": "Select a wallet on the left to get started with a different wallet provider."
      }
    }
  },

  "get_options": {
    "title": "Get started with %{wallet}",
    "short_title": "Get %{wallet}",
    "mobile": {
      "title": "%{wallet} for Mobile",
      "description": "Use the mobile wallet to explore the world of Ethereum.",
      "download": {
        "label": "Get the app"
      }
    },
    "extension": {
      "title": "%{wallet} for %{browser}",
      "description": "Access your wallet right from your favorite web browser.",
      "download": {
        "label": "Add to %{browser}"
      }
    },
    "desktop": {
      "title": "%{wallet} for %{platform}",
      "description": "Access your wallet natively from your powerful desktop.",
      "download": {
        "label": "Add to %{platform}"
      }
    }
  },

  "get_mobile": {
    "title": "Install %{wallet}",
    "description": "Scan with your phone to download on iOS or Android",
    "continue": {
      "label": "Continue"
    }
  },

  "get_instructions": {
    "mobile": {
      "connect": {
        "label": "Connect"
      },
      "learn_more": {
        "label": "Learn More"
      }
    },
    "extension": {
      "refresh": {
        "label": "Refresh"
      },
      "learn_more": {
        "label": "Learn More"
      }
    },
    "desktop": {
      "connect": {
        "label": "Connect"
      },
      "learn_more": {
        "label": "Learn More"
      }
    }
  },

  "chains": {
    "title": "Switch Networks",
    "wrong_network": "Wrong network detected, switch or disconnect to continue.",
    "confirm": "Confirm in Wallet",
    "switching_not_supported": "Your wallet does not support switching networks from %{appName}. Try switching networks from within your wallet instead.",
    "switching_not_supported_fallback": "Your wallet does not support switching networks from this app. Try switching networks from within your wallet instead.",
    "disconnect": "Disconnect",
    "connected": "Connected"
  },

  "profile": {
    "disconnect": {
      "label": "Disconnect"
    },
    "copy_address": {
      "label": "Copy Address",
      "copied": "Copied!"
    },
    "explorer": {
      "label": "View more on explorer"
    },
    "transactions": {
      "description": "%{appName} transactions will appear here...",
      "description_fallback": "Your transactions will appear here...",
      "recent": {
        "title": "Recent Transactions"
      },
      "clear": {
        "label": "Clear All"
      }
    }
  },

  "wallet_connectors": {
    "ready": {
      "qr_code": {
        "step1": {
          "description": "Add Ready to your home screen for faster access to your wallet.",
          "title": "Open the Ready app"
        },
        "step2": {
          "description": "Create a wallet and username, or import an existing wallet.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the Scan QR button"
        }
      }
    },

    "berasig": {
      "extension": {
        "step1": {
          "title": "Install the BeraSig extension",
          "description": "We recommend pinning BeraSig to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "best": {
      "qr_code": {
        "step1": {
          "title": "Open the Best Wallet app",
          "description": "Add Best Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "bifrost": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Bifrost Wallet on your home screen for quicker access.",
          "title": "Open the Bifrost Wallet app"
        },
        "step2": {
          "description": "Create or import a wallet using your recovery phrase.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      }
    },

    "bitget": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Bitget Wallet on your home screen for quicker access.",
          "title": "Open the Bitget Wallet app"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      },

      "extension": {
        "step1": {
          "description": "We recommend pinning Bitget Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Bitget Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "bitski": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Bitski to your taskbar for quicker access to your wallet.",
          "title": "Install the Bitski extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "bitverse": {
      "qr_code": {
        "step1": {
          "title": "Open the Bitverse Wallet app",
          "description": "Add Bitverse Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "bloom": {
      "desktop": {
        "step1": {
          "title": "Open the Bloom Wallet app",
          "description": "We recommend putting Bloom Wallet on your home screen for quicker access."
        },
        "step2": {
          "description": "Create or import a wallet using your recovery phrase.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you have a wallet, click on Connect to connect via Bloom. A connection prompt in the app will appear for you to confirm the connection.",
          "title": "Click on Connect"
        }
      }
    },

    "bybit": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Bybit on your home screen for faster access to your wallet.",
          "title": "Open the Bybit app"
        },
        "step2": {
          "description": "You can easily backup your wallet using our backup feature on your phone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      },

      "extension": {
        "step1": {
          "description": "Click at the top right of your browser and pin Bybit Wallet for easy access.",
          "title": "Install the Bybit Wallet extension"
        },
        "step2": {
          "description": "Create a new wallet or import an existing one.",
          "title": "Create or Import a wallet"
        },
        "step3": {
          "description": "Once you set up Bybit Wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "binance": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Binance on your home screen for faster access to your wallet.",
          "title": "Open the Binance app"
        },
        "step2": {
          "description": "You can easily backup your wallet using our backup feature on your phone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the WalletConnect button"
        }
      },
      "extension": {
        "step1": {
          "title": "Install the Binance Wallet extension",
          "description": "We recommend pinning Binance Wallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "coin98": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Coin98 Wallet on your home screen for faster access to your wallet.",
          "title": "Open the Coin98 Wallet app"
        },
        "step2": {
          "description": "You can easily backup your wallet using our backup feature on your phone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the WalletConnect button"
        }
      },

      "extension": {
        "step1": {
          "description": "Click at the top right of your browser and pin Coin98 Wallet for easy access.",
          "title": "Install the Coin98 Wallet extension"
        },
        "step2": {
          "description": "Create a new wallet or import an existing one.",
          "title": "Create or Import a wallet"
        },
        "step3": {
          "description": "Once you set up Coin98 Wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "coinbase": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Coinbase Wallet on your home screen for quicker access.",
          "title": "Open the Coinbase Wallet app"
        },
        "step2": {
          "description": "You can easily backup your wallet using the cloud backup feature.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      },

      "extension": {
        "step1": {
          "description": "We recommend pinning Coinbase Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Coinbase Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "compass": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Compass Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Compass Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "core": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Core on your home screen for faster access to your wallet.",
          "title": "Open the Core app"
        },
        "step2": {
          "description": "You can easily backup your wallet using our backup feature on your phone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the WalletConnect button"
        }
      },

      "extension": {
        "step1": {
          "description": "We recommend pinning Core to your taskbar for quicker access to your wallet.",
          "title": "Install the Core extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "fox": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting FoxWallet on your home screen for quicker access.",
          "title": "Open the FoxWallet app"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      }
    },

    "frontier": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Frontier Wallet on your home screen for quicker access.",
          "title": "Open the Frontier Wallet app"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      },

      "extension": {
        "step1": {
          "description": "We recommend pinning Frontier Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Frontier Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "im_token": {
      "qr_code": {
        "step1": {
          "title": "Open the imToken app",
          "description": "Put imToken app on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap Scanner Icon in top right corner",
          "description": "Choose New Connection, then scan the QR code and confirm the prompt to connect."
        }
      }
    },

    "iopay": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting ioPay on your home screen for faster access to your wallet.",
          "title": "Open the ioPay app"
        },
        "step2": {
          "description": "You can easily backup your wallet using our backup feature on your phone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the WalletConnect button"
        }
      }
    },

    "kaikas": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Kaikas to your taskbar for quicker access to your wallet.",
          "title": "Install the Kaikas extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the Kaikas app",
          "description": "Put Kaikas app on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap Scanner Icon in top right corner",
          "description": "Choose New Connection, then scan the QR code and confirm the prompt to connect."
        }
      }
    },

    "kaia": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Kaia to your taskbar for quicker access to your wallet.",
          "title": "Install the Kaia extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the Kaia app",
          "description": "Put Kaia app on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap Scanner Icon in top right corner",
          "description": "Choose New Connection, then scan the QR code and confirm the prompt to connect."
        }
      }
    },

    "kraken": {
      "qr_code": {
        "step1": {
          "title": "Open the Kraken Wallet app",
          "description": "Add Kraken Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "kresus": {
      "qr_code": {
        "step1": {
          "title": "Open the Kresus Wallet app",
          "description": "Add Kresus Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "magicEden": {
      "extension": {
        "step1": {
          "title": "Install the Magic Eden extension",
          "description": "We recommend pinning Magic Eden to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret recovery phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "metamask": {
      "qr_code": {
        "step1": {
          "title": "Open the MetaMask app",
          "description": "We recommend putting MetaMask on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      },

      "extension": {
        "step1": {
          "title": "Install the MetaMask extension",
          "description": "We recommend pinning MetaMask to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "nestwallet": {
      "extension": {
        "step1": {
          "title": "Install the NestWallet extension",
          "description": "We recommend pinning NestWallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "okx": {
      "qr_code": {
        "step1": {
          "title": "Open the OKX Wallet app",
          "description": "We recommend putting OKX Wallet on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      },

      "extension": {
        "step1": {
          "title": "Install the OKX Wallet extension",
          "description": "We recommend pinning OKX Wallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "omni": {
      "qr_code": {
        "step1": {
          "title": "Open the Omni app",
          "description": "Add Omni to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your home screen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "1inch": {
      "qr_code": {
        "step1": {
          "description": "Put 1inch Wallet on your home screen for faster access to your wallet.",
          "title": "Open the 1inch Wallet app"
        },
        "step2": {
          "description": "Create a wallet and username, or import an existing wallet.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the Scan QR button"
        }
      }
    },

    "token_pocket": {
      "qr_code": {
        "step1": {
          "title": "Open the TokenPocket app",
          "description": "We recommend putting TokenPocket on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      },

      "extension": {
        "step1": {
          "title": "Install the TokenPocket extension",
          "description": "We recommend pinning TokenPocket to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "trust": {
      "qr_code": {
        "step1": {
          "title": "Open the Trust Wallet app",
          "description": "Put Trust Wallet on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap WalletConnect in Settings",
          "description": "Choose New Connection, then scan the QR code and confirm the prompt to connect."
        }
      },

      "extension": {
        "step1": {
          "title": "Install the Trust Wallet extension",
          "description": "Click at the top right of your browser and pin Trust Wallet for easy access."
        },
        "step2": {
          "title": "Create or Import a wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up Trust Wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "uniswap": {
      "qr_code": {
        "step1": {
          "title": "Open the Uniswap app",
          "description": "Add Uniswap Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "zerion": {
      "qr_code": {
        "step1": {
          "title": "Open the Zerion app",
          "description": "We recommend putting Zerion on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      },

      "extension": {
        "step1": {
          "title": "Install the Zerion extension",
          "description": "We recommend pinning Zerion to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "rainbow": {
      "qr_code": {
        "step1": {
          "title": "Open the Rainbow app",
          "description": "We recommend putting Rainbow on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "You can easily backup your wallet using our backup feature on your phone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "enkrypt": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Enkrypt Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Enkrypt Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "frame": {
      "extension": {
        "step1": {
          "description": "We recommend pinning Frame to your taskbar for quicker access to your wallet.",
          "title": "Install Frame & the companion extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "one_key": {
      "extension": {
        "step1": {
          "title": "Install the OneKey Wallet extension",
          "description": "We recommend pinning OneKey Wallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "paraswap": {
      "qr_code": {
        "step1": {
          "title": "Open the ParaSwap app",
          "description": "Add ParaSwap Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      }
    },

    "phantom": {
      "extension": {
        "step1": {
          "title": "Install the Phantom extension",
          "description": "We recommend pinning Phantom to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret recovery phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "rabby": {
      "extension": {
        "step1": {
          "title": "Install the Rabby extension",
          "description": "We recommend pinning Rabby to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "ronin": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting Ronin Wallet on your home screen for quicker access.",
          "title": "Open the Ronin Wallet app"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      },

      "extension": {
        "step1": {
          "description": "We recommend pinning Ronin Wallet to your taskbar for quicker access to your wallet.",
          "title": "Install the Ronin Wallet extension"
        },
        "step2": {
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension.",
          "title": "Refresh your browser"
        }
      }
    },

    "ramper": {
      "extension": {
        "step1": {
          "title": "Install the Ramper extension",
          "description": "We recommend pinning Ramper to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "safeheron": {
      "extension": {
        "step1": {
          "title": "Install the Core extension",
          "description": "We recommend pinning Safeheron to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "taho": {
      "extension": {
        "step1": {
          "title": "Install the Taho extension",
          "description": "We recommend pinning Taho to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "wigwam": {
      "extension": {
        "step1": {
          "title": "Install the Wigwam extension",
          "description": "We recommend pinning Wigwam to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "talisman": {
      "extension": {
        "step1": {
          "title": "Install the Talisman extension",
          "description": "We recommend pinning Talisman to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import an Ethereum Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your recovery phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "ctrl": {
      "extension": {
        "step1": {
          "title": "Install the CTRL Wallet extension",
          "description": "We recommend pinning CTRL Wallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "zeal": {
      "qr_code": {
        "step1": {
          "title": "Open the Zeal app",
          "description": "Add Zeal Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the QR icon and scan",
          "description": "Tap the QR icon on your homescreen, scan the code and confirm the prompt to connect."
        }
      },
      "extension": {
        "step1": {
          "title": "Install the Zeal extension",
          "description": "We recommend pinning Zeal to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "safepal": {
      "extension": {
        "step1": {
          "title": "Install the SafePal Wallet extension",
          "description": "Click at the top right of your browser and pin SafePal Wallet for easy access."
        },
        "step2": {
          "title": "Create or Import a wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up SafePal Wallet, click below to refresh the browser and load up the extension."
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the SafePal Wallet app",
          "description": "Put SafePal Wallet on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap WalletConnect in Settings",
          "description": "Choose New Connection, then scan the QR code and confirm the prompt to connect."
        }
      }
    },

    "desig": {
      "extension": {
        "step1": {
          "title": "Install the Desig extension",
          "description": "We recommend pinning Desig to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "subwallet": {
      "extension": {
        "step1": {
          "title": "Install the SubWallet extension",
          "description": "We recommend pinning SubWallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your recovery phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the SubWallet app",
          "description": "We recommend putting SubWallet on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "clv": {
      "extension": {
        "step1": {
          "title": "Install the CLV Wallet extension",
          "description": "We recommend pinning CLV Wallet to your taskbar for quicker access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the CLV Wallet app",
          "description": "We recommend putting CLV Wallet on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret phrase with anyone."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "okto": {
      "qr_code": {
        "step1": {
          "title": "Open the Okto app",
          "description": "Add Okto to your home screen for quick access"
        },
        "step2": {
          "title": "Create an MPC Wallet",
          "description": "Create an account and generate a wallet"
        },
        "step3": {
          "title": "Tap WalletConnect in Settings",
          "description": "Tap the Scan QR icon at the top right and confirm the prompt to connect."
        }
      }
    },

    "ledger": {
      "desktop": {
        "step1": {
          "title": "Open the Ledger Live app",
          "description": "We recommend putting Ledger Live on your home screen for quicker access."
        },
        "step2": {
          "title": "Set up your Ledger",
          "description": "Set up a new Ledger or connect to an existing one."
        },
        "step3": {
          "title": "Connect",
          "description": "A connection prompt will appear for you to connect your wallet."
        }
      },
      "qr_code": {
        "step1": {
          "title": "Open the Ledger Live app",
          "description": "We recommend putting Ledger Live on your home screen for quicker access."
        },
        "step2": {
          "title": "Set up your Ledger",
          "description": "You can either sync with the desktop app or connect your Ledger."
        },
        "step3": {
          "title": "Scan the code",
          "description": "Tap WalletConnect then Switch to Scanner. After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "valora": {
      "qr_code": {
        "step1": {
          "title": "Open the Valora app",
          "description": "We recommend putting Valora on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or import a wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "gate": {
      "qr_code": {
        "step1": {
          "title": "Open the Gate app",
          "description": "We recommend putting Gate on your home screen for quicker access."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      },
      "extension": {
        "step1": {
          "title": "Install the Gate extension",
          "description": "We recommend pinning Gate to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Be sure to back up your wallet using a secure method. Never share your secret recovery phrase with anyone."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you set up your wallet, click below to refresh the browser and load up the extension."
        }
      }
    },

    "gemini": {
      "qr_code": {
        "step1": {
          "title": "Open keys.gemini.com",
          "description": "Visit keys.gemini.com on your mobile browser - no app download required."
        },
        "step2": {
          "title": "Create Your Wallet Instantly",
          "description": "Set up your smart wallet in seconds using your device's built-in authentication."
        },
        "step3": {
          "title": "Scan to Connect",
          "description": "Scan the QR code to instantly connect your wallet - it just works."
        }
      },
      "extension": {
        "step1": {
          "title": "Go to keys.gemini.com",
          "description": "No extensions or downloads needed - your wallet lives securely in the browser."
        },
        "step2": {
          "title": "One-Click Setup",
          "description": "Create your smart wallet instantly with passkey authentication - easier than any wallet out there."
        },
        "step3": {
          "title": "Connect and Go",
          "description": "Approve the connection and you're ready - the unopinionated wallet that just works."
        }
      }
    },

    "xportal": {
      "qr_code": {
        "step1": {
          "description": "Put xPortal on your home screen for faster access to your wallet.",
          "title": "Open the xPortal app"
        },
        "step2": {
          "description": "Create a wallet or import an existing one.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the Scan QR button"
        }
      }
    },

    "mew": {
      "qr_code": {
        "step1": {
          "description": "We recommend putting MEW Wallet on your home screen for quicker access.",
          "title": "Open the MEW Wallet app"
        },
        "step2": {
          "description": "You can easily backup your wallet using the cloud backup feature.",
          "title": "Create or Import a Wallet"
        },
        "step3": {
          "description": "After you scan, a connection prompt will appear for you to connect your wallet.",
          "title": "Tap the scan button"
        }
      }
    },

    "zilpay": {
      "qr_code": {
        "step1": {
          "title": "Open the ZilPay app",
          "description": "Add ZilPay to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "nova": {
      "qr_code": {
        "step1": {
          "title": "Open the Nova Wallet app",
          "description": "Add Nova Wallet to your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "meco": {
      "qr_code": {
        "step1": {
          "title": "Open the MeCo Wallet app",
          "description": "Put MeCo Wallet on your home screen for faster access to your wallet."
        },
        "step2": {
          "title": "Create or Import a Wallet",
          "description": "Create a new wallet or import an existing one."
        },
        "step3": {
          "title": "Tap the scan button",
          "description": "After you scan, a connection prompt will appear for you to connect your wallet."
        }
      }
    },

    "anchorage_digital": {
      "extension": {
        "step1": {
          "title": "Install the Anchorage Digital extension",
          "description": "We recommend pinning Anchorage Digital to your taskbar for easier access to your wallet."
        },
        "step2": {
          "title": "Scan the QR code to login",
          "description": "Securely connect your organization's wallets to dApps with institutional-grade security."
        },
        "step3": {
          "title": "Refresh your browser",
          "description": "Once you log in, click below to refresh the browser and load up the extension."
        }
      }
    }
  }
}
`;e.s(["f",0,t])},43971,61023,e=>{"use strict";var t=e.i(10722),o=e.i(53477);function r(e,t={}){let{key:n="custom",methods:a,name:i="Custom Provider",retryDelay:s}=t;return({retryCount:r})=>(0,o.f)({key:n,methods:a,name:i,request:e.request.bind(e),retryCount:t.retryCount??r,retryDelay:s,type:"custom"})}e.s(["f",0,r],61023);var n=e.i(58346),a=e.i(41691),i=e.i(70908);async function s(e,o={}){let l,{assertChainId:c=!0}=o;if(o.connector){let{connector:t}=o;if("reconnecting"===e.state.status&&!t.getAccounts&&!t.getChainId)throw new i.g({connector:t});let[r,n]=await Promise.all([t.getAccounts().catch(e=>{if(null===o.account)return[];throw e}),t.getChainId()]);l={accounts:r,chainId:n,connector:t}}else l=e.state.connections.get(e.state.current);if(!l)throw new i.z;let p=o.chainId??l.chainId,u=await l.connector.getChainId();if(c&&u!==p)throw new i.p({connectionChainId:p,connectorChainId:u});let h=l.connector;if(h.getClient)return h.getClient({chainId:p});let d=(0,a.f)(o.account??l.accounts[0]);if(d&&(d.address=(0,n.A)(d.address)),o.account&&!l.accounts.some(e=>e.toLowerCase()===d.address.toLowerCase()))throw new i.T({address:d.address,connector:h});let y=e.chains.find(e=>e.id===p),w=await l.connector.getProvider({chainId:p});return(0,t.g)({account:d,chain:y,name:"Connector Client",transport:e=>r(w)({...e,retryCount:0})})}e.s(["f",0,s],43971)},53413,(e,t,o)=>{"use strict";var r=Object.prototype.hasOwnProperty,n="~";function a(){}function i(e,t,o){this.fn=e,this.context=t,this.once=o||!1}function s(e,t,o,r,a){if("function"!=typeof o)throw TypeError("The listener must be a function");var s=new i(o,r||e,a),l=n?n+t:t;return e._events[l]?e._events[l].fn?e._events[l]=[e._events[l],s]:e._events[l].push(s):(e._events[l]=s,e._eventsCount++),e}function l(e,t){0==--e._eventsCount?e._events=new a:delete e._events[t]}function c(){this._events=new a,this._eventsCount=0}Object.create&&(a.prototype=Object.create(null),new a().__proto__||(n=!1)),c.prototype.eventNames=function(){var e,t,o=[];if(0===this._eventsCount)return o;for(t in e=this._events)r.call(e,t)&&o.push(n?t.slice(1):t);return Object.getOwnPropertySymbols?o.concat(Object.getOwnPropertySymbols(e)):o},c.prototype.listeners=function(e){var t=n?n+e:e,o=this._events[t];if(!o)return[];if(o.fn)return[o.fn];for(var r=0,a=o.length,i=Array(a);r<a;r++)i[r]=o[r].fn;return i},c.prototype.listenerCount=function(e){var t=n?n+e:e,o=this._events[t];return o?o.fn?1:o.length:0},c.prototype.emit=function(e,t,o,r,a,i){var s=n?n+e:e;if(!this._events[s])return!1;var l,c,p=this._events[s],u=arguments.length;if(p.fn){switch(p.once&&this.removeListener(e,p.fn,void 0,!0),u){case 1:return p.fn.call(p.context),!0;case 2:return p.fn.call(p.context,t),!0;case 3:return p.fn.call(p.context,t,o),!0;case 4:return p.fn.call(p.context,t,o,r),!0;case 5:return p.fn.call(p.context,t,o,r,a),!0;case 6:return p.fn.call(p.context,t,o,r,a,i),!0}for(c=1,l=Array(u-1);c<u;c++)l[c-1]=arguments[c];p.fn.apply(p.context,l)}else{var h,d=p.length;for(c=0;c<d;c++)switch(p[c].once&&this.removeListener(e,p[c].fn,void 0,!0),u){case 1:p[c].fn.call(p[c].context);break;case 2:p[c].fn.call(p[c].context,t);break;case 3:p[c].fn.call(p[c].context,t,o);break;case 4:p[c].fn.call(p[c].context,t,o,r);break;default:if(!l)for(h=1,l=Array(u-1);h<u;h++)l[h-1]=arguments[h];p[c].fn.apply(p[c].context,l)}}return!0},c.prototype.on=function(e,t,o){return s(this,e,t,o,!1)},c.prototype.once=function(e,t,o){return s(this,e,t,o,!0)},c.prototype.removeListener=function(e,t,o,r){var a=n?n+e:e;if(!this._events[a])return this;if(!t)return l(this,a),this;var i=this._events[a];if(i.fn)i.fn!==t||r&&!i.once||o&&i.context!==o||l(this,a);else{for(var s=0,c=[],p=i.length;s<p;s++)(i[s].fn!==t||r&&!i[s].once||o&&i[s].context!==o)&&c.push(i[s]);c.length?this._events[a]=1===c.length?c[0]:c:l(this,a)}return this},c.prototype.removeAllListeners=function(e){var t;return e?(t=n?n+e:e,this._events[t]&&l(this,t)):(this._events=new a,this._eventsCount=0),this},c.prototype.off=c.prototype.removeListener,c.prototype.addListener=c.prototype.on,c.prefixed=n,c.EventEmitter=c,t.exports=c},85373,50158,e=>{"use strict";var t=e.i(53413);t.default,e.s([],85373),e.s(["EventEmitter",()=>t.default],50158)},71119,(e,t,o)=>{t.exports=e.r(91144)},34073,e=>{"use strict";let t,o,r=(()=>{let e=[];for(let t=1;t<=40;t++){let o=(16*t+128)*t+64;if(t>=2){let e=Math.floor(t/7)+2;o-=(25*e-10)*e-55,t>=7&&(o-=36)}e.push(o>>>3)}return e})(),n=["low","medium","quartile","high"],a={low:[7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],medium:[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],quartile:[13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],high:[17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]},i={low:[1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],medium:[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],quartile:[1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],high:[1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]},s={low:1,medium:0,quartile:3,high:2},l="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:",c={numeric:1,alphanumeric:2,byte:4},p={numeric:[10,12,14],alphanumeric:[9,11,13],byte:[8,16,16]},u=(()=>{let e=new Uint8Array(510),t=new Uint8Array(256);for(let o=0,r=1;o<255;o++)e[o]=e[o+255]=r,t[r]=o,256&(r<<=1)&&(r^=285);return{exp:e,log:t}})(),h=[],d=new Int32Array(8);function y(e,t){let o=r[e-1],n=a[t][e-1],s=i[t][e-1],l=Math.floor(o/s)-n;return{words:n,numBlocks:s,shortBlocks:s-o%s,blockLen:l,capacity:(o-n*s)*8}}let w=e=>{throw Error(e)};function f(e){if("number"!=typeof e)throw TypeError(`"ver" expected number, got type=${typeof e}`);if(!Number.isSafeInteger(e))throw RangeError(`"ver" expected safe integer, got ${e}`);if(e<1||e>40)throw RangeError(`Invalid version=${e}. Expected number [1..40]`);return e}let m=(()=>{let e=new Int8Array(128).fill(-1);for(let t=0;t<l.length;t++)e[l.charCodeAt(t)]=t;return e})(),b=(()=>{let e=new Uint8Array(72);for(let t=0;t<12;t++)for(let o=0;o<6;o++)e[6*t+o]=function(e,t){let o=e%2,r=t%2,n=e%3,a=t%3*n%3,i=o&r,s=0;return o===r&&(s|=1),0===r&&(s|=2),0===n&&(s|=4),(e+t)%3==0&&(s|=8),(Math.floor(t/2)+Math.floor(e/3))%2==0&&(s|=16),i+a===0&&(s|=32),(i+a)%2==0&&(s|=64),((o^r)+a)%2==0&&(s|=128),s}(o,t);return e})(),g=(()=>{let e=new Uint8Array(65536);for(let t=1;t<e.length;t++)e[t]=e[t>>>1]+(1&t);return e})(),k=e=>g[65535&e]+g[e>>>16],W=new Int32Array(32),x=e=>{let t=e+31>>>5;return{size:e,words:t,v:new Int32Array(t*e)}},C=(e,t,o,r)=>{let n=o*e.words+(t>>>5),a=1<<(31&t);e.v[n]=r?e.v[n]|a:e.v[n]&~a};function v(e,t){let{size:o,words:r,v:n}=e;for(let e=0;e<o;e+=32)for(let a=0;a<r;a++){let i=Math.min(32,o-e);for(let t=0;t<i;t++)W[t]=n[(e+t)*r+a];W.fill(0,i),function(e){let t=[0x55555555,0x33333333,0xf0f0f0f,0xff00ff,65535];for(let o=0;o<5;o++){let r=t[o],n=1<<o;for(let t=0;t<32;t+=n<<1)for(let o=0;o<n;o++){let a=e[t+o],i=e[t+o+n],s=(a>>>n^i)&r;e[t+o]=a^s<<n,e[t+o+n]=i^s}}}(W);for(let r=0,n=32*a;r<32&&n<o;r++,n++)t.v[n*t.words+(e>>>5)]=W[r]}}function I(e){let{size:t,words:o,v:r}=e,n=31&t?~(-1<<(31&t)):-1,a=0;for(let e=0;e<o;e++){let i=e===o-1?n:-1,s=r[3*o+e],l=-1,c=r[e]^r[o+e],p=r[o+e]^r[2*o+e],u=r[2*o+e]^s;for(let n=0,h=4*o+e;n<=t-5;n++,h+=o){let e=r[h],t=s^e,o=~(c|p|u|t)&i;o&&(a+=k(o)+2*k(o&l)),l=c,c=p,p=u,u=t,s=e}}return a}function A(e){let{size:t,words:o,v:r}=e,n=31&t?~(-1<<(31&t)):-1,a=0;for(let e=0;e<o;e++){let i=e===o-1?n:-1,s=e,l=r[s],c=r[s+=o],p=r[s+=o],u=r[s+=o],h=r[s+=o],d=r[s+=o],y=r[s+=o],w=r[s+=o],f=r[s+=o],m=r[s+=o];for(let e=0;e<=t-11;e++){let e=r[s+=o],t=i&l&~c&p&u&h&~d&y&~(w|f|m|e),n=i&~(l|c|p|u)&h&~d&y&w&f&~m&e;a+=k(t)+k(n),l=c,c=p,p=u,u=h,h=d,d=y,y=w,w=f,f=m,m=e}}return a}let _=(e,t)=>{if("number"!=typeof e)throw TypeError(`"${t}" expected number, got type=${typeof e}`);if(!Number.isSafeInteger(e))throw RangeError(`"${t}" expected safe integer, got ${e}`);return e},O=(e,t)=>{if("string"!=typeof e)throw TypeError(`"${t}" expected string, got type=${typeof e}`);return e},R=(e,t,o)=>{let r,n,a;return e.map[t]>=0&&e.map[o]>=0&&1==(r=e.m,n=e.map[t],a=e.map[o],r.v[a*r.words+(n>>>5)]>>>(31&n)&1)},q=["█","▀","▄"," "],T=(()=>{let e=[];for(let t=0;t<256;t++)e.push(q[t>>6]+q[t>>4&3]+q[t>>2&3]+q[3&t]);return e})(),B=e=>e<10?1:e<100?2:e<1e3?3:e<1e4?4:String(e).length,N=e=>e<0?1+B(-e):B(e);function S(e){let t=e.W,o=t*t,r=Math.floor(o/126),n=o%126,a=new Uint8Array(408+128*r+2+n+4),i=0,s=e=>{a[i++]=255&e,a[i++]=e>>>8};for(let e of[71,73,70,56,55,97])a[i++]=e;s(t),s(t),a[i++]=246,i+=2,a[i++]=255,a[i++]=255,a[i++]=255,i+=381,a[i++]=44,i+=4,s(t),s(t),a[i++]=0,a[i++]=7;let{m:l,map:c}=e,{words:p,v:u}=l,h=new Uint8Array(t),d=a.length-4-o,y=-2;for(let e=0,o=d;e<t;e++,o+=t){let r=c[e];if(r!==y&&(y=r,h.fill(0),r>=0)){let e=r*p;for(let o=0;o<t;o++){let t=c[o];t>=0&&(h[o]=u[e+(t>>>5)]>>>(31&t)&1)}}a.set(h,o)}for(let e=0,t=d;e<o;e+=126,t+=126){let r=o-e<126?o-e:126;a[i++]=r+1,a[i++]=128,a.copyWithin(i,t,t+r),i+=r}return 0===n&&(a[i++]=1,a[i++]=128),a[i++]=1,a[i++]=129,a[i++]=0,a[i++]=59,a}function M(e,r="raw",a={}){var i;if(O(e,"text"),O(r,"output"),"object"!=typeof a||null===a||Array.isArray(a))throw TypeError(`"opts" expected object, got type=${typeof a}`);let g=a.version;void 0!==g&&(g=f(g));let W=void 0!==a.ecc?a.ecc:"medium";n.includes(W)||w(`invalid ecc=${W}`);let E=void 0!==a.encoding?a.encoding:function(e){let t="numeric";for(let o=0;o<e.length;o++){let r=m[e.charCodeAt(o)];if(!(r>=0))return"byte";r>9&&(t="alphanumeric")}return t}(e);if(p[E]||w(`invalid encoding=${E}`),"byte"!==E){let t="numeric"===E?10:l.length;for(let o=0;o<e.length;o++){let r=m[e.charCodeAt(o)];if(!(r>=0&&r<t)){let r=String.fromCodePoint(e.codePointAt(o));w(`Unknown letter: "${r}". Allowed: ${l.slice(0,t)}`)}}}void 0!==a.mask&&(0>_(a.mask,"opts.mask")||a.mask>7)&&w(`invalid mask=${a.mask}`);let P=a.textEncoder;if("byte"===E&&void 0===P){let t,o=(i=void 0===g?40:g,Math.min((1<<(t=p.byte[Math.floor((i+7)/17)]))-1,Math.floor((y(i,W).capacity-4-t)/8)));(e.length>o||function(e){let t=0;for(let o=0;o<e.length;o++){let r=e.charCodeAt(o);if(r<128)t++;else if(r<2048)t+=2;else if(r<55296||r>57343)t+=3;else if(r<=56319&&o+1<e.length){let r=e.charCodeAt(o+1);r>=56320&&r<=57343?(t+=4,o++):t+=3}else t+=3}return t}(e)>o)&&w("Capacity overflow")}let $="byte"===E?(void 0!==P?P:e=>new TextEncoder().encode(e))(e):void 0;if(void 0!==$&&!($ instanceof Uint8Array||ArrayBuffer.isView($)&&"Uint8Array"===$.constructor.name&&"BYTES_PER_ELEMENT"in $&&1===$.BYTES_PER_ELEMENT))throw TypeError(`"opts.textEncoder" expected Uint8Array, got type=${typeof $}`);let L="byte"===E?$.length:e.length,U="numeric"===E?10*Math.floor(L/3)+[0,4,7][L%3]:"alphanumeric"===E?11*Math.floor(L/2)+L%2*6:8*L;if(void 0===g){for(g=1;g<=40;g++){let e=p[E][Math.floor((g+7)/17)];if(L<1<<e&&4+e+U<=y(g,W).capacity)break}g>40&&w("Capacity overflow")}else{let e=p[E][Math.floor((g+7)/17)];(L>=1<<e||4+e+U>y(g,W).capacity)&&w("Capacity overflow")}let Q=function(e,t,o,r,n){let a=y(e,t),i=p[r][Math.floor((e+7)/17)],s="byte"===r?n.length:o.length;s>=1<<i&&w("Capacity overflow");let l=new Uint8Array(a.capacity>>>3),f=0,b=0,g=0,k=(e,t)=>{for(f=f<<t|e,b+=t;b>=8;)l[g++]=f>>>(b-=8)&255};if(k(c[r],4),k(s,i),"numeric"===r)for(let e=0;e<s;e+=3){let t=Math.min(3,s-e);k(Number(o.slice(e,e+t)),[0,4,7,10][t])}else if("alphanumeric"===r){for(let e=0;e+1<s;e+=2)k(45*m[o.charCodeAt(e)]+m[o.charCodeAt(e+1)],11);1&s&&k(m[o.charCodeAt(s-1)],6)}else for(let e=0;e<n.length;e++)k(n[e],8);let W=8*g+b;W>a.capacity&&w("Capacity overflow"),b&&(l[g]=f<<8-b&255),7&(W+=Math.min(4,a.capacity-W))&&(W+=8-(7&W));for(let e=W>>>3,t=0;e<l.length;e++,t^=1)l[e]=t?17:236;let{words:x,numBlocks:C,shortBlocks:v,blockLen:I}=a,A=function(e){let t=h[e];if(void 0!==t)return t;let o=function(e){let{exp:t,log:o}=u,r=new Uint8Array(e);r[e-1]=1;for(let n=0,a=1;n<e;n++){for(let n=0;n<e;n++){let i=r[n];r[n]=(i?t[o[i]+o[a]]:0)^(n+1<e?r[n+1]:0)}a=t[o[a]+1]}return r}(e),{exp:r,log:n}=u,a=e+3>>>2,i=new Int32Array(256*a);for(let t=1;t<256;t++){let s=n[t];for(let l=0;l<e;l++){let e=o[l];e&&(i[t*a+(l>>>2)]|=r[n[e]+s]<<8*(3&l))}}return h[e]={gen:o,mul32:i}}(x),_=[],O=[];for(let e=0,t=0;e<C;e++){let o=I+(e<v?0:1);_.push(l.subarray(t,t+o)),O.push(function(e,t,o){let r=t.length,n=o.length>>>8,a=n-1,i=d.fill(0,0,n);for(let t=0;t<e.length;t++){let r=i[0],s=(e[t]^255&r)*n;for(let e=0;e<a;e++){let t=i[e+1];i[e]=(r>>>8|t<<24)^o[s+e],r=t}i[a]=r>>>8^o[s+a]}let s=new Uint8Array(r);for(let e=0;e<r;e++)s[e]=i[e>>>2]>>>8*(3&e);return s}(_[e],A.gen,A.mul32)),t+=o}let R=new Uint8Array(l.length+x*C),q=0;for(let e=0;e<=I;e++)for(let t of _)e<t.length&&(R[q++]=t[e]);for(let e=0;e<x;e++)for(let t of O)R[q++]=t[e];return R}(g,W,e,E,$),j=function(e,o,r,n,a=!1){(void 0===t||t.ver!==e)&&(t=function(e){let t=21+4*(e-1),o=x(t),r=new Uint8Array(t*t),n=(e,n,a)=>{C(o,e,n,a),r[n*t+e]=1};for(let[e,o]of[[0,0],[t-7,0],[0,t-7]])for(let r=-1;r<8;r++)for(let a=-1;a<8;a++){let i=e+a,s=o+r;i<0||s<0||i>=t||s>=t||n(i,s,+!!(a>=0&&a<7&&r>=0&&r<7&&(0===a||6===a||0===r||6===r||a>1&&a<5&&r>1&&r<5)))}let a=function(e){if(1===(e=f(e)))return[];let t=21+4*(e-1)-7,o=Math.ceil((t-6)/28),r=Math.floor((t-6)/o);r%2?r+=1:(t-6)%o*2>=o&&(r+=2);let n=[6];for(let e=1;e<o;e++)n.push(t-(o-e)*r);return n.push(t),n}(e);for(let e of a)for(let o of a)if(!r[e*t+o])for(let t=-2;t<=2;t++)for(let r=-2;r<=2;r++){let a=1!==Math.max(Math.abs(r),Math.abs(t));n(o+r,e+t,+!!a)}for(let e=0;e<t;e++)r[6*t+e]||n(e,6,+(e%2==0)),r[e*t+6]||n(6,e,+(e%2==0));for(let e=0;e<9;e++)6!==e&&(n(8,e,0),n(e,8,0)),e<8&&(n(t-1-e,8,0),n(8,t-1-e,0));if(e>=7)for(let e=0;e<18;e++){let o=t-11+e%3,r=e/3|0;n(o,r,0),n(r,o,0)}let i=[];for(let e=0;e<8;e++)i.push(x(t));let s=new Uint16Array(t*t),l=0;for(let e=t-1,n=-1,a=t-1;e>0;e-=2,n=-n)for(6===e&&(e=5);;a+=n){for(let n=0;n<2;n++){let c=e-n;if(r[a*t+c])continue;let p=a*o.words+(c>>>5);s[l++]=p<<5|31&c;for(let e=0,t=b[a%12*6+c%6];t;e++,t>>=1)1&t&&(i[e].v[p]|=1<<(31&c))}if(a+n<0||a+n>=t)break}let c=new Int32Array(l>>>1);for(let e=0;e+1<l;e+=2){let t=s[e],o=s[e+1];t>>>5==o>>>5&&(31&t)==(31&o)+1&&(c[e>>>1]=t>>>5<<6|(31&o)<<1|1)}let p=i.map(e=>{let o=x(t);return v(e,o),o.v});return{ver:e,tpl:o.v,pos:s.slice(0,l),pair:c,planes:i.map(e=>e.v),planesT:p,work:[x(t),x(t),x(t),x(t)]}}(e));let{tpl:i,pos:l,pair:c,planes:p,planesT:u,work:h}=t,[d,y,w,m]=h;d.v.set(i);let g=Math.min(8*r.length,l.length);for(let e=0;e<g;e+=2){let t=r[e>>>3]>>>6-(7&e)&3;if(0===t)continue;let o=c[e>>>1];if(1&o)d.v[o>>>6]|=t<<(o>>>1&31);else{if(2&t){let t=l[e];d.v[t>>>5]|=1<<(31&t)}if(1&t){let t=l[e+1];d.v[t>>>5]|=1<<(31&t)}}}let W=n;if(void 0===W){v(d,y);let e=1/0;for(let t=0;t<8;t++){let o=p[t],r=u[t];for(let e=0;e<w.v.length;e++)w.v[e]=d.v[e]^o[e],m.v[e]=y.v[e]^r[e];let n=function(e,t,o=1/0){let{size:r,words:n,v:a}=e,i=I(e)+I(t);if(i>=o)return i;let s=~(-1<<r-32*(n-1)-1),l=0,c=0;for(let e=0;e<r;e++)for(let t=0;t<n;t++){let o=a[e*n+t];if(c+=k(o),e===r-1)continue;let i=a[(e+1)*n+t],p=~(o^i)&~(o^(o>>>1|(t+1<n?a[e*n+t+1]:0)<<31))&~(i^(i>>>1|(t+1<n?a[(e+1)*n+t+1]:0)<<31));t===n-1&&(p&=s),l+=k(p)}let p=r*r,u=i+3*l+10*Math.ceil(Math.max(0,Math.abs(100*c-50*p)-5*p)/(5*p));return u>=o?u:u+40*(A(e)+A(t))}(w,m,e);n<e&&(e=n,W=t)}}let _=p[W];for(let e=0;e<d.v.length;e++)d.v[e]^=_[e];return a||function(e,t,o,r){let n=e.size,a=function(e,t){let o=s[e]<<3|t,r=o;for(let e=0;e<10;e++)r=r<<1^(r>>9)*1335;return(o<<10|r)^21522}(o,r);for(let t=0;t<15;t++){let o=a>>t&1;t<6?C(e,8,t,o):t<8?C(e,8,t+1,o):8===t?C(e,7,8,o):C(e,14-t,8,o),t<8?C(e,n-1-t,8,o):C(e,8,n-15+t,o)}if(C(e,8,n-8,1),t>=7){let o=function(e){let t=e;for(let e=0;e<12;e++)t=t<<1^(t>>11)*7973;return e<<12|t}(t);for(let t=0;t<18;t++){let r=o>>t&1,a=n-11+t%3,i=t/3|0;C(e,a,i,r),C(e,i,a,r)}}}(d,e,o,W),d}(g,W,Q,a.mask),K=void 0===a.border?2:_(a.border,"opts.border");if(K<=0)throw RangeError(`invalid border=${K}`);let V=void 0===a.scale?1:_(a.scale,"opts.scale");if(V<=0||V>1024)throw RangeError(`invalid scale factor: ${V}`);let Y=(j.size+2*K)*V,D="ascii"===r||"gif"===r||"data-url"===r?4096:1024;if(Y>D)throw RangeError(`invalid opts: output is ${Y}x${Y} (max ${D}), reduce border/scale`);let Z=new Int32Array(Y);for(let e=0;e<Y;e++){let t=Math.floor(e/V)-K;Z[e]=t>=0&&t<j.size?t:-1}let z={m:j,W:Y,map:Z};return"raw"===r?function(e){let{m:t,W:o,map:r}=e,n=Array(o),{words:a,v:i}=t;for(let e=0;e<o;e++){let t=r[e],s=Array(o);if(t<0)for(let e=0;e<o;e++)s[e]=!1;else{let e=t*a;for(let t=0;t<o;t++){let o=r[t];s[t]=o>=0&&(i[e+(o>>>5)]>>>(31&o)&1)==1}}n[e]=s}return n}(z):"ascii"===r?function(e){let{m:t,W:o,map:r}=e,{words:n,v:a}=t,i="";for(let e=0;e<o;e+=2){let t=r[e],s=e+1<o?r[e+1]:-2,l=t*n,c=s*n,p=0,u=0;for(let e=0;e<o;e++){let o=r[e],n=+(-2===s);o>=0&&(t>=0&&a[l+(o>>>5)]>>>(31&o)&1&&(n|=2),s>=0&&a[c+(o>>>5)]>>>(31&o)&1&&(n|=1)),p=p<<2|n,4==++u&&(i+=T[p],p=0,u=0)}for(let e=0;e<u;e++)i+=q[p>>2*(u-1-e)&3];i+="\n"}return i}(z):"term"===r?function(e){let t=e.W,o="\x1b[0m",r="";for(let n=0;n<t;n++){for(let a=0;a<t;a++)r+=R(e,a,n)?`\x1b[40m  ${o}`:`\x1b[1;47m  ${o}`;r+="\n"}return r}(z):"svg"===r?function(e,t){let{m:r,W:n,map:a}=e,{words:i,v:s}=r;(void 0===o||o.W!==n)&&(o={W:n,cmds:Array(4*n)});let l=o.cmds,c=`<svg viewBox="0 0 ${n} ${n}" xmlns="http://www.w3.org/2000/svg">`,p="",u=0,h=0,d=!1;for(let e=0;e<n;e++){let o=a[e];if(o<0)continue;let r=o*i;for(let o=0;o<n;o++){let i,y=a[o];if(y<0||!(s[r+(y>>>5)]>>>(31&y)&1))continue;if(!t){c+=`<rect x="${o}" y="${e}" width="1" height="1" />`;continue}let w=o-u,f=e-h;if(d&&o>=10&&f<=1&&N(w)+1<=B(o)+B(e)){let e=(2*f+1)*n+w;void 0===(i=l[e])&&(i=l[e]=`m${w} ${f}h1v1h-1Z`)}else{let t;t=d&&N(w)+N(f)<=B(o)+B(e)?`m${w} ${f}`:`M${o} ${e}`,i=`${t}h1v1${o<10?`H${o}`:"h-1"}Z`}p+=i,u=o,h=e,d=!0}}return t&&(c+=`<path d="${p}"/>`),c+"</svg>"}(z,void 0===a.optimize||a.optimize):"gif"===r?S(z):"data-url"===r?function(e){let t;if("function"==typeof e.toBase64)t=e.toBase64();else{let o="";for(let t=0;t<e.length;t+=8192)o+=String.fromCharCode(...e.subarray(t,t+8192));t=btoa(o)}return"data:image/gif;base64,"+t}(S(z)):w(`Unknown output: ${r}`)}e.s(["U",0,M,"Z",0,M])},53477,e=>{"use strict";var t=e.i(90210),o=e.i(87897),r=e.i(59955),n=e.i(5826);let a=new(e.i(28169)).f(8192);var i=e.i(91798),s=e.i(76547);function l(e){if(e instanceof t.f)return e.walk(e=>e instanceof o.y||e instanceof o.V)}var c=e.i(72634);e.s(["f",0,function({key:e,methods:o,name:p,request:u,retryCount:h=3,retryDelay:d=150,timeout:y,type:w},f){return{config:{key:e,methods:o,name:p,request:u,retryCount:h,retryDelay:d,timeout:y,type:w},request:function(e,o={}){return async(c,p={})=>{let{dedupe:u=!1,methods:h,retryDelay:d=150,retryCount:y=3,signal:w,uid:f}={...o,...p},{method:m}=c;if(h?.exclude?.includes(m)||h?.include&&!h.include.includes(m))throw new r.b(Error("method not supported"),{method:m});if(w?.aborted)throw(0,n.l)(w);let b=u?function(e,t=0){let o=0xdeadbeef^t,r=0x41c6ce57^t;for(let t=0;t<e.length;t++){let n=e.charCodeAt(t);o=Math.imul(o^n,0x9e3779b1),r=Math.imul(r^n,0x5f356495)}return o=Math.imul(o^o>>>16,0x85ebca6b)^Math.imul(r^r>>>16,0xc2b2ae35),(0x100000000*(2097151&(r=Math.imul(r^r>>>16,0x85ebca6b)^Math.imul(o^o>>>16,0xc2b2ae35)))+(o>>>0)).toString(36)}(`${f}.${(0,s.f)(c)}`):void 0;return function(e,{enabled:t=!0,id:o}){if(!t||!o)return e();if(a.get(o))return a.get(o);let r=e().finally(()=>a.delete(o));return a.set(o,r),r}(()=>(0,i.f)(async()=>{try{return await e(c,w?{signal:w}:void 0)}catch(e){if(w?.aborted)throw(0,n.l)(w);if((0,n.c)(e))throw e;switch(e.code){case r.Q.code:throw new r.Q(e);case r.P.code:throw new r.P(e);case r.X.code:throw new r.X(e,{method:c.method});case r.u.code:throw new r.u(e);case r.D.code:throw new r.D(e);case r.L.code:throw new r.L(e);case r.V.code:throw new r.V(e);case r.j.code:throw new r.j(e);case r.g.code:throw new r.g(e);case r.b.code:throw new r.b(e,{method:c.method});case r.H.code:throw new r.H(e);case r.J.code:throw new r.J(e);case r.k.code:throw new r.k(e);case r.$.code:throw new r.$(e);case r.q.code:throw new r.q(e);case r.p.code:throw new r.p(e);case r.r.code:throw new r.r(e);case r.S.code:throw new r.S(e);case r.E.code:throw new r.E(e);case r.d.code:throw new r.d(e);case r.a.code:throw new r.a(e);case r.s.code:throw new r.s(e);case r.Y.code:throw new r.Y(e);case r.Z.code:throw new r.Z(e);case r.T.code:throw new r.T(e);case 5e3:throw new r.k(e);case r.B.code:throw new r.B(e);default:if(e instanceof t.f)throw e;throw new r.U(e)}}},{delay:({count:e,error:t})=>{let o=l(t)?.headers?.get("Retry-After");if(o){let e=Number.parseInt(o,10);if(!Number.isNaN(e))return 1e3*e;let t=Date.parse(o)-Date.now();if(t>0)return t}return~~(1<<e)*d},retryCount:y,signal:w,shouldRetry:({error:e})=>(function(e){if((0,n.c)(e))return!1;let t=l(e)?.status;if("code"in e&&"number"==typeof e.code){if(-1===e.code||e.code===r.H.code||e.code===r.D.code||429===e.code||-32007===e.code)return!0;if(!t)return!1}return!t||403===t||408===t||413===t||429===t||500===t||502===t||503===t||504===t||!1})(e)}),{enabled:u,id:b})}}(u,{methods:o,retryCount:h,retryDelay:d,uid:(0,c.f)()}),value:f}}],53477)},37810,93955,e=>{"use strict";var t=e.i(87897),o=e.i(88518),r=e.i(10050),n=e.i(5826),a=e.i(66923),i=e.i(76547);let s={current:0,take(){return this.current++},reset(){this.current=0}};function l(e,o={}){let{url:r,headers:u}=function(e){try{let t=new URL(e),o=(()=>{if(t.username){let e=`${decodeURIComponent(t.username)}:${decodeURIComponent(t.password)}`;return t.username="",t.password="",{url:t.toString(),headers:{Authorization:`Basic ${btoa(e)}`}}}})();return{url:t.toString(),...o}}catch{return{url:e}}}(e);return{async request(e){let{body:l,fetchFn:h=o.fetchFn??fetch,maxResponseBodySize:d=o.maxResponseBodySize??0xa00000,onRequest:y=o.onRequest,onResponse:w=o.onResponse,timeout:f=o.timeout??1e4}=e,m={...o.fetchOptions??{},...e.fetchOptions??{}},{headers:b,method:g,signal:k}=m;try{let e,{response:o,responseBody:n}=await (0,a.f)(async({signal:e})=>{let{signal:t,cleanup:o}=function(e){let t=e.filter(e=>!!e);if(t.length<2)return{signal:t[0]??null,cleanup:()=>{}};let o=new AbortController,r=()=>{n(),o.abort(t.find(e=>e.aborted)?.reason)},n=()=>{for(let e of t)e.removeEventListener("abort",r)};for(let e of t){if(e.aborted){n(),o.abort(e.reason);break}e.addEventListener("abort",r)}return{signal:o.signal,cleanup:n}}([k,f>0?e:null]);try{let e={...m,body:Array.isArray(l)?(0,i.f)(l.map(e=>({jsonrpc:"2.0",id:e.id??s.take(),...e}))):(0,i.f)({jsonrpc:"2.0",id:l.id??s.take(),...l}),headers:{...u,"Content-Type":"application/json",...b},method:g||"POST",signal:t},o=new Request(r,e),n=await y?.(o,e)??{...e,url:r},a=await h(n.url??r,n);w&&await w(a);let p=await c(a,{maxResponseBodySize:d});return{response:a,responseBody:p}}finally{o()}},{errorInstance:new t.t({body:l,url:r}),timeout:f,signal:!0});if(o.headers.get("Content-Type")?.startsWith("application/json"))e=JSON.parse(n);else{e=n;try{e=JSON.parse(e||"{}")}catch(t){if(o.ok)throw t;e={error:e}}}let W=Array.isArray(l)&&Array.isArray(e)&&1===e.length?e[0]:e;if(!o.ok){if(p(W))throw new t.V({body:l,error:W.error,headers:o.headers,status:o.status,url:r});throw new t.y({body:l,details:(0,i.f)(e.error)||o.statusText,headers:o.headers,status:o.status,url:r})}if(!Array.isArray(l)||!l.length||Array.isArray(e)&&e.length>=l.length)return e;if(!p(W))throw Error(`Expected ${l.length} responses to batch request.`);return l.map(()=>W)}catch(e){if(k?.aborted)throw(0,n.l)(k);if((0,n.c)(e)||e instanceof t.y||e instanceof t.S||e instanceof t.V||e instanceof t.t)throw e;throw new t.y({body:l,cause:e,url:r})}}}}async function c(e,{maxResponseBodySize:o}){if(!1===o)return e.text();let r=e.headers.get("Content-Length");if(r){let e=Number(r);if(e>o)throw new t.S({maxSize:o,size:e})}if(!e.body){let r=await e.text(),n=new TextEncoder().encode(r).length;if(n>o)throw new t.S({maxSize:o,size:n});return r}let n=e.body.getReader(),a=new TextDecoder,i="",s=0;try{for(;;){let{done:e,value:r}=await n.read();if(e)break;if((s+=r.byteLength)>o)throw await n.cancel(),new t.S({maxSize:o,size:s});i+=a.decode(r,{stream:!0})}return i+=a.decode()}finally{n.releaseLock()}}function p(e){return"number"==typeof e?.error?.code&&"string"==typeof e?.error?.message}e.s(["f",0,l],93955);var u=e.i(53477);let h=0,d=new WeakMap;e.s(["f",0,function(e,n={}){let{batch:a,fetchFn:i,fetchOptions:s,key:c="http",maxResponseBodySize:p,methods:y,name:w="HTTP JSON-RPC",onFetchRequest:f,onFetchResponse:m,retryDelay:b,raw:g}=n;return({chain:k,retryCount:W,timeout:x})=>{let{batchSize:C=1e3,wait:v=0}="object"==typeof a?a:{},I=n.retryCount??W,A=x??n.timeout??1e4,_=e||k?.rpcUrls.default.http[0];if(!_)throw new o.f;let O=l(_,{fetchFn:i,fetchOptions:s,maxResponseBodySize:p,onRequest:f,onResponse:m,timeout:A});return(0,u.f)({key:c,methods:y,name:w,async request({method:e,params:o},n){let i={method:e,params:o},s=n?.signal?{signal:n.signal}:void 0,{schedule:l}=(0,r.f)({id:`${_}.${function(e){if(!e)return"default";let t=d.get(e);if(void 0!==t)return t;let o=h++;return d.set(e,o),o}(n?.signal)}`,wait:v,shouldSplitBatch:e=>e.length>C,fn:e=>O.request({body:e,fetchOptions:s}),sort:(e,t)=>e.id-t.id}),c=async e=>a?l(e):[await O.request({body:e,fetchOptions:s})],[{error:p,result:u}]=await c(i).catch(e=>{if(g&&e instanceof t.V)return[{error:e.cause,result:void 0}];throw e});if(g)return{error:p,result:u};if(p)throw new t.V({body:i,error:p,url:_});return u},retryCount:I,retryDelay:b,timeout:A,type:"http"},{fetchOptions:s,url:_})}}],37810)},88518,e=>{"use strict";var t=e.i(90210);class o extends t.f{constructor(){super("No URL was provided to the Transport. Please provide a valid RPC URL to the Transport.",{docsPath:"/docs/clients/intro",name:"UrlRequiredError"})}}e.s(["f",0,o])},66923,e=>{"use strict";var t=e.i(5826);e.s(["f",0,function(e,{errorInstance:o=Error("timed out"),timeout:r,signal:n}){return new Promise((a,i)=>{(async()=>{let s,l=new AbortController;try{r>0&&(s=setTimeout(()=>{n?l.abort():i(o)},r)),a(await e({signal:l?.signal||null}))}catch(e){if(l?.signal.aborted&&(0,t.c)(e))return void i(o);i(e)}finally{clearTimeout(s)}})()})}])},33241,e=>{"use strict";var t=e.i(20738);let o=2*Math.PI*14,r=o/8;e.s(["f",0,function({size:e=34,lit:n=4,label:a}){let i=Math.max(0,Math.min(4,n));return(0,t.jsxs)("svg",{className:"brand-mark",width:e,height:e,viewBox:"0 0 40 40",role:a?"img":void 0,"aria-label":a,"aria-hidden":!a||void 0,children:[(0,t.jsx)("circle",{cx:"20",cy:"20",r:"14",fill:"none",stroke:"var(--ink)",strokeWidth:"10.5"}),(0,t.jsx)("circle",{cx:"20",cy:"20",r:"14",fill:"none",stroke:"var(--white)",strokeWidth:"7.5"}),(0,t.jsx)("circle",{cx:"20",cy:"20",r:"14",fill:"none",stroke:"var(--rule-soft)",strokeWidth:"7.5",strokeDasharray:`${r} ${r}`,transform:"rotate(-22.5 20 20)"}),i>0&&(0,t.jsx)("circle",{cx:"20",cy:"20",r:"14",fill:"none",stroke:"var(--rescue)",strokeWidth:"7.5",strokeDasharray:Array.from({length:i},()=>`${r} ${r}`).join(" ")+` 0 ${o}`,transform:"rotate(-112.5 20 20)"})]})}])}]);