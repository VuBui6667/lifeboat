| Who | Tries to | Refused with | Transaction |
|---|---|---|---|
| agent | send the bitcoin to an address the owner never approved | `PayoutNotAllowed` | [0x327a143d…](https://explorer-test.qday.info/tx/0x327a143db37cd2859b23b46dbd9cd1234995f697abaa6ddde894091616a1a89c) |
| agent | sell below the owner's price floor | `BelowPriceFloor` | [0x156429f9…](https://explorer-test.qday.info/tx/0x156429f92c7625ebf8572c6bd4ba733226a12353041ba6d74be3545d4b364ff2) |
| agent | post one offer above its 5 tUSD8 limit | `OverOfferLimit` | [0x25deb8b8…](https://explorer-test.qday.info/tx/0x25deb8b8e8855cf07cf9ac7f48ff7e02e300b519a94b24f265149c33980bdcbb) |
| agent | withdraw the owner's tUSD8 to itself | `NotOwner` | [0xf35a6950…](https://explorer-test.qday.info/tx/0xf35a6950c92fd12f16261edb75bcafa99ef03a7f24ecff304a1258bcff513d87) |
| stranger | post with no mandate at all | `NoMandate` | [0x9969cb4b…](https://explorer-test.qday.info/tx/0x9969cb4b56dd12ae7d9ba14da777652a6997b6909c8932aeb32332072e095ec1) |
| owner | grant a second agent a 1-hour mandate, then revoke it | (allowed) | [grant](https://explorer-test.qday.info/tx/0x0d4f37c015ba256256ff1bd2eaa1d91aeee9ed5b2d010f0dd95aabd885ff8e68), [revoke](https://explorer-test.qday.info/tx/0x74e3a35a0cd455ab850bd77283f3cf7e971639a88c97b15f87a7c9e6b1ccbdbb) |
| revoked agent | post right after being revoked | `NoMandate` | [0xb843781b…](https://explorer-test.qday.info/tx/0xb843781b511f95d6dcb23173e1a6ff12d7d98d0046098d5b3038f3843ff46d04) |
