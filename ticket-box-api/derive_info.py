from pycardano.crypto.bip32 import HDWallet
from pycardano import (
    PaymentExtendedSigningKey,
    PaymentExtendedVerificationKey,
    ScriptPubkey,
    Address,
    Network,
)

MNEMONIC = "coil basic orchard melt emotion dirt job height tunnel kick purpose wedding awake lumber guide fruit comic snap cup swap problem above minor month"

hdwallet = HDWallet.from_mnemonic(MNEMONIC)
child    = hdwallet.derive_from_path("m/1852'/1815'/0'/0/0")

# xprivate_key = 64 bytes extended key (left 32-byte scalar + right 32-byte nonce)
skey   = PaymentExtendedSigningKey.from_primitive(child.xprivate_key)
vkey   = PaymentExtendedVerificationKey.from_signing_key(skey)
policy = ScriptPubkey(vkey.hash())
addr   = Address(payment_part=vkey.hash(), network=Network.TESTNET)

print("POLICY_ID:    ", policy.hash().payload.hex())
print("ADMIN_ADDRESS:", str(addr))


