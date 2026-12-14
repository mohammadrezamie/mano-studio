# Independent refreshed Beta 4 retained-byte audit preparation

Branch scope: review only, not public release. The product pin is 73333d28db0bbb0eeabb4eb17ea7d3f94e64eb2f, head 8e07b9eaf2b44eb99c1013739e120d8932dcb827, checkout e062986382179ef127d6c5045c7ae8f291847a0e, run 49409339706 (#796). The known run, source, channel, reviewed runtime, agreement and MPL digest pins are fixed independently of future package claims. The existing original #786 audit is unchanged.

Before enabling a Windows audit workflow or opening a qualification PR, record the exact successful run's tree, artifact IDs, archive lengths and digests, Setup and embedded application lengths and digests in a separate beta4-refresh-review-pins.json. No placeholder ledger is committed. Cross-check artifact metadata and both retained reports against their source and exact bytes. The new entry point enforces exact identity, ordered parents, field inventory and sizes before delegating the original independent readback, ZIP/member checks, Microsoft Authenticode and PE observation. It never executes Setup or infers acceptance.

Run synthetic contracts with python -m unittest scripts.test_audit_beta4_refresh_review scripts.test_audit_beta4_review scripts.test_audit_retained_offline_candidate scripts.test_review_public_signing_metadata. Once the actual ledger is available, use a separate read-only Windows job invoking python -m scripts.audit_beta4_refresh_review --seven <trusted 7-Zip> --output <new report>. No audit success is claimed before execution. Graphify a012eb2 was consulted for the original audit and retained-byte checks.

Guest installation, runtime skip, publisher assent and public distribution remain independent. No change to prior candidate archives or public releases.
