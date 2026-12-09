// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Lifeboat} from "./Lifeboat.sol";

/// @notice The part of an ERC-8004 identity registry (an ERC-721 of agents) that Purser reads.
interface IAgentIdentity {
    function ownerOf(uint256 agentId) external view returns (address);
}

/// @title Purser
/// @notice A maker's smart account for Lifeboat. The owner keeps the tUSD8 here and lets an agent
///         sell it for bitcoin under a mandate the contract enforces, so a compromised or confused
///         agent cannot do more than the owner allowed:
///         - it posts only to Bitcoin addresses the owner registered in advance, each used once, so
///           the bitcoin always lands in the owner's wallet;
///         - it never sells below the owner's price floor;
///         - it never commits more than its spending cap, nor more than its per-offer limit;
///         - its mandate expires on its own, the owner can revoke it at any moment, and it is tied
///           to the agent's ERC-8004 identity, so moving that identity away ends the agent's power.
///         The owner can always cancel any offer and withdraw. Every grant, post, cancel and
///         withdrawal is an event, so the trail is on chain.
/// @dev Purser is the maker of the offers it posts: Lifeboat returns cancelled offers and
///      forfeited bonds here, and pays the taker on a fill.
contract Purser {
    using SafeERC20 for IERC20;

    struct Mandate {
        uint256 agentId; // ERC-8004 identity the agent must still own; 0 = none required
        uint64 expiresAt; // unix time after which the agent can do nothing
        uint64 minSatsPerToken; // price floor: satoshis per whole tUSD8 (1e6 units)
        uint128 maxOffer; // largest single offer, in tUSD8 units
        uint128 cap; // most tUSD8 the agent may commit over the mandate (fills count, cancels give back)
        uint128 committed; // tUSD8 in the agent's offers so far, less what was cancelled
        bool active;
    }

    struct Posted {
        address agent; // zero when the owner posted it
        uint128 amount;
    }

    uint256 private constant UNIT = 1e6; // one tUSD8

    address public immutable owner;
    Lifeboat public immutable boat;
    IERC20 public immutable token;
    IAgentIdentity public immutable identity;

    mapping(address agent => Mandate) private _mandates;
    /// @notice Bitcoin output scripts the owner approved for agent offers, not yet used.
    mapping(bytes32 scriptHash => bool) public payoutAllowed;
    mapping(uint256 offerId => Posted) public posted;

    event MandateGranted(
        address indexed agent,
        uint256 indexed agentId,
        uint64 expiresAt,
        uint64 minSatsPerToken,
        uint128 maxOffer,
        uint128 cap
    );
    event MandateRevoked(address indexed agent);
    event PayoutAdded(bytes32 indexed scriptHash, bytes script);
    event PayoutRemoved(bytes32 indexed scriptHash);
    event OfferPosted(uint256 indexed offerId, address indexed agent, uint256 amount, uint64 priceSats);
    event OfferWithdrawn(uint256 indexed offerId, address indexed by);
    event Withdrawn(address indexed to, uint256 amount);

    error NotOwner();
    error ZeroAddress();
    error NoMandate();
    error MandateExpired();
    error NotIdentityOwner();
    error OverOfferLimit();
    error OverCap();
    error BelowPriceFloor();
    error PayoutNotAllowed();
    error NotYours();
    error BadMandate();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address owner_, Lifeboat boat_, IAgentIdentity identity_) {
        if (owner_ == address(0) || address(boat_) == address(0)) revert ZeroAddress();
        owner = owner_;
        boat = boat_;
        token = boat_.token();
        identity = identity_;
    }

    // ---------------------------------------------------------------------------------------------
    // Owner
    // ---------------------------------------------------------------------------------------------

    /// @notice Gives `agent` a new mandate, replacing any earlier one (its spending starts at zero).
    function grant(
        address agent,
        uint256 agentId,
        uint64 expiresAt,
        uint64 minSatsPerToken,
        uint128 maxOffer,
        uint128 cap
    ) external onlyOwner {
        if (agent == address(0)) revert ZeroAddress();
        if (expiresAt <= block.timestamp || minSatsPerToken == 0 || maxOffer == 0 || cap < maxOffer) {
            revert BadMandate();
        }
        if (agentId != 0) {
            if (address(identity) == address(0) || identity.ownerOf(agentId) != agent) {
                revert NotIdentityOwner();
            }
        }
        _mandates[agent] = Mandate({
            agentId: agentId,
            expiresAt: expiresAt,
            minSatsPerToken: minSatsPerToken,
            maxOffer: maxOffer,
            cap: cap,
            committed: 0,
            active: true
        });
        emit MandateGranted(agent, agentId, expiresAt, minSatsPerToken, maxOffer, cap);
    }

    /// @notice Ends `agent`'s mandate at once. Its open offers stay on the book until cancelled.
    function revoke(address agent) external onlyOwner {
        if (!_mandates[agent].active) revert NoMandate();
        _mandates[agent].active = false;
        emit MandateRevoked(agent);
    }

    /// @notice Approves Bitcoin output scripts (addresses in the owner's wallet) for agent offers.
    function addPayouts(bytes[] calldata scripts) external onlyOwner {
        for (uint256 i = 0; i < scripts.length; i++) {
            bytes32 h = keccak256(scripts[i]);
            payoutAllowed[h] = true;
            emit PayoutAdded(h, scripts[i]);
        }
    }

    function removePayouts(bytes32[] calldata scriptHashes) external onlyOwner {
        for (uint256 i = 0; i < scriptHashes.length; i++) {
            payoutAllowed[scriptHashes[i]] = false;
            emit PayoutRemoved(scriptHashes[i]);
        }
    }

    /// @notice Posts an offer directly, to any script. The owner is not bound by a mandate.
    function post(uint256 amount, uint64 priceSats, bytes calldata script)
        external
        onlyOwner
        returns (uint256 id)
    {
        payoutAllowed[keccak256(script)] = false;
        id = _post(address(0), amount, priceSats, script);
    }

    function withdraw(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        emit Withdrawn(to, amount);
        token.safeTransfer(to, amount);
    }

    // ---------------------------------------------------------------------------------------------
    // Agent
    // ---------------------------------------------------------------------------------------------

    /// @notice Posts an offer within the caller's mandate, paid to a script the owner approved.
    function postAsAgent(uint256 amount, uint64 priceSats, bytes calldata script)
        external
        returns (uint256 id)
    {
        Mandate storage m = _live(msg.sender);
        if (amount > m.maxOffer) revert OverOfferLimit();
        if (m.committed + amount > m.cap) revert OverCap();
        // priceSats / (amount / UNIT) >= minSatsPerToken, without rounding in the agent's favour
        if (uint256(priceSats) * UNIT < uint256(m.minSatsPerToken) * amount) revert BelowPriceFloor();
        bytes32 h = keccak256(script);
        if (!payoutAllowed[h]) revert PayoutNotAllowed();
        payoutAllowed[h] = false;
        m.committed += uint128(amount);
        id = _post(msg.sender, amount, priceSats, script);
    }

    // ---------------------------------------------------------------------------------------------
    // Either
    // ---------------------------------------------------------------------------------------------

    /// @notice Cancels an open offer. The owner may cancel any; an agent with a live mandate only its
    ///         own. A cancelled agent offer gives its amount back to that agent's cap.
    function cancel(uint256 id) external {
        Posted memory p = posted[id];
        if (msg.sender != owner) {
            if (p.agent != msg.sender) revert NotYours();
            _live(msg.sender);
        }
        if (p.agent != address(0)) {
            Mandate storage m = _mandates[p.agent];
            m.committed = m.committed > p.amount ? m.committed - p.amount : 0;
        }
        emit OfferWithdrawn(id, msg.sender);
        boat.cancelOffer(id);
    }

    // ---------------------------------------------------------------------------------------------
    // Reading
    // ---------------------------------------------------------------------------------------------

    function mandate(address agent) external view returns (Mandate memory) {
        return _mandates[agent];
    }

    /// @notice Whether `agent` may act now, and how much of its cap is left.
    function room(address agent) external view returns (bool live, uint256 left) {
        Mandate memory m = _mandates[agent];
        live = m.active && block.timestamp < m.expiresAt
            && (m.agentId == 0 || identity.ownerOf(m.agentId) == agent);
        left = m.cap > m.committed ? m.cap - m.committed : 0;
    }

    // ---------------------------------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------------------------------

    function _live(address agent) private view returns (Mandate storage m) {
        m = _mandates[agent];
        if (!m.active) revert NoMandate();
        if (block.timestamp >= m.expiresAt) revert MandateExpired();
        if (m.agentId != 0 && identity.ownerOf(m.agentId) != agent) revert NotIdentityOwner();
    }

    function _post(address agent, uint256 amount, uint64 priceSats, bytes calldata script)
        private
        returns (uint256 id)
    {
        token.forceApprove(address(boat), amount);
        id = boat.createOffer(amount, priceSats, script);
        posted[id] = Posted({agent: agent, amount: uint128(amount)});
        emit OfferPosted(id, agent, amount, priceSats);
    }
}
