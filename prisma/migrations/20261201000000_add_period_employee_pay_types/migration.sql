CREATE TABLE `period_employee_pay_types` (
    `data_group_id` BIGINT NOT NULL,
    `employee_id` VARCHAR(50) NOT NULL,
    `pay_type` ENUM('HARIAN', 'BULANAN') NOT NULL,
    PRIMARY KEY (`data_group_id`, `employee_id`),
    CONSTRAINT `period_employee_pay_types_data_group_id_fkey`
        FOREIGN KEY (`data_group_id`) REFERENCES `data_groups`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
