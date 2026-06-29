# Backup and Restore Drill

## Frequency
- Weekly snapshot backup verification.
- Monthly restore drill to staging.

## Drill Steps
1. Take timestamped backup of MongoDB.
2. Restore to isolated staging DB.
3. Run sanity checks:
   - user count
   - paid orders count
   - payment/refund consistency
4. Record RTO and RPO.

## Pass Criteria
- Restore completed within target RTO.
- Data consistency checks pass with zero critical drift.
